package com.drivingschool;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Course;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonHistoryEventType;
import com.drivingschool.entity.LessonStatusHistory;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.LessonStatusHistoryRepository;
import com.drivingschool.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Multi-threaded concurrency, history, numbering, and guard tests for Phase 3 scheduling.
 *
 * NOTE: Intentionally NOT annotated with @Transactional so worker threads commit real MySQL
 * transactions and actually exercise PESSIMISTIC_WRITE row locks and DB unique slot indexes.
 * Run ONLY against an isolated test database (never a shared dev database).
 */
@SpringBootTest
@AutoConfigureMockMvc
class Phase3ConcurrencyAndHistoryTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private LessonStatusHistoryRepository historyRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void concurrentSameLearnerBookingWithDifferentResourcesAllowsExactlyOne() throws Exception {
        String tag = UUID.randomUUID().toString().substring(0, 8);
        createTestUser("CC Staff " + tag, "cc.staff." + tag + "@driveeaze.test", Role.STAFF);
        String staffToken = login("cc.staff." + tag + "@driveeaze.test");

        Course carCourse = courseRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(c -> "Car Learner".equals(c.getName()))
                .findFirst()
                .orElseThrow();

        Long learnerId = createLearner(staffToken, "CC Learner " + tag, "cc.lrn." + tag + "@driveeaze.test", randomPhone());
        Long enrollmentId = createEnrollment(staffToken, learnerId, carCourse.getId());

        Long inst1 = createInstructor(staffToken, "CC-I1-" + tag, "Inst One " + tag, randomPhone(), List.of("CAR"));
        Long inst2 = createInstructor(staffToken, "CC-I2-" + tag, "Inst Two " + tag, randomPhone(), List.of("CAR"));
        addAvailability(staffToken, inst1, "MONDAY", "08:00", "13:00");
        addAvailability(staffToken, inst2, "MONDAY", "08:00", "13:00");

        Long veh1 = createVehicle(staffToken, "MH12CC" + tag.substring(0, 4).toUpperCase(), "Swift CC", "CAR");
        Long veh2 = createVehicle(staffToken, "MH12DD" + tag.substring(0, 4).toUpperCase(), "i20 CC", "CAR");

        LocalDate nextMonday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY));

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> futures = new ArrayList<>();

        futures.add(pool.submit(() -> {
            ready.countDown();
            start.await();
            return postLessonStatus(staffToken, enrollmentId, inst1, veh1, nextMonday, "09:00", null);
        }));
        futures.add(pool.submit(() -> {
            ready.countDown();
            start.await();
            return postLessonStatus(staffToken, enrollmentId, inst2, veh2, nextMonday, "09:00", null);
        }));

        ready.await();
        start.countDown();

        int createdCount = 0;
        int conflictCount = 0;
        for (Future<Integer> future : futures) {
            int code = future.get();
            if (code == 201) {
                createdCount++;
            } else if (code == 409) {
                conflictCount++;
            }
        }
        pool.shutdownNow();

        assertEquals(1, createdCount, "Exactly one concurrent booking for the same learner must succeed");
        assertEquals(1, conflictCount, "The competing concurrent booking must fail with 409 Conflict");
    }

    @Test
    void scheduleRescheduleCancelRecordAppendOnlyHistoryAndLessonNumber() throws Exception {
        String tag = UUID.randomUUID().toString().substring(0, 8);
        createTestUser("HS Staff " + tag, "hs.staff." + tag + "@driveeaze.test", Role.STAFF);
        String staffToken = login("hs.staff." + tag + "@driveeaze.test");

        Course carCourse = courseRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(c -> "Car Learner".equals(c.getName()))
                .findFirst()
                .orElseThrow();

        Long learnerId = createLearner(staffToken, "HS Learner " + tag, "hs.lrn." + tag + "@driveeaze.test", randomPhone());
        Long enrollmentId = createEnrollment(staffToken, learnerId, carCourse.getId());
        Long inst = createInstructor(staffToken, "HS-I1-" + tag, "Inst HS " + tag, randomPhone(), List.of("CAR"));
        addAvailability(staffToken, inst, "TUESDAY", "08:00", "13:00");
        Long veh = createVehicle(staffToken, "MH12HS" + tag.substring(0, 4).toUpperCase(), "Swift HS", "CAR");
        LocalDate nextTuesday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.TUESDAY));

        // Past date rejected
        int pastStatus = postLessonStatus(staffToken, enrollmentId, inst, veh, LocalDate.now().minusDays(2), "09:00", null);
        assertEquals(400, pastStatus);

        // Wrong duration (30 min instead of 45 min for Car Learner) rejected
        int badDurationStatus = postLessonStatus(staffToken, enrollmentId, inst, veh, nextTuesday, "09:00", "09:30");
        assertEquals(400, badDurationStatus);

        // Create valid lesson
        MvcResult createRes = mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollmentId,
                                "instructorId", inst,
                                "vehicleId", veh,
                                "lessonDate", nextTuesday.toString(),
                                "startTime", "09:00"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long lessonId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        Lesson saved = lessonRepository.findById(lessonId).orElseThrow();
        assertNotNull(saved.getLessonNumber());
        assertTrue(saved.getLessonNumber().startsWith("LSN-"));

        // Reschedule lesson
        mockMvc.perform(patch("/api/lessons/" + lessonId + "/reschedule")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "lessonDate", nextTuesday.toString(),
                                "startTime", "10:00"
                        ))))
                .andExpect(status().isOk());

        // Cancel lesson
        mockMvc.perform(patch("/api/lessons/" + lessonId + "/cancel")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk());

        List<LessonStatusHistory> history = historyRepository.findByLessonIdOrderByChangedAtAsc(lessonId);
        assertEquals(3, history.size());
        assertEquals(LessonHistoryEventType.SCHEDULED, history.get(0).getEventType());
        assertEquals(LessonHistoryEventType.RESCHEDULED, history.get(1).getEventType());
        assertEquals(LessonHistoryEventType.CANCELLED, history.get(2).getEventType());
    }

    private int postLessonStatus(
            String token,
            Long enrollmentId,
            Long instructorId,
            Long vehicleId,
            LocalDate date,
            String startTime,
            String endTime
    ) throws Exception {
        Map<String, Object> body = endTime != null
                ? Map.of(
                        "enrollmentId", enrollmentId,
                        "instructorId", instructorId,
                        "vehicleId", vehicleId,
                        "lessonDate", date.toString(),
                        "startTime", startTime,
                        "endTime", endTime
                )
                : Map.of(
                        "enrollmentId", enrollmentId,
                        "instructorId", instructorId,
                        "vehicleId", vehicleId,
                        "lessonDate", date.toString(),
                        "startTime", startTime
                );

        return mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private Long createLearner(String token, String name, String email, String phone) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", name,
                                "email", email,
                                "phone", phone
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long createEnrollment(String token, Long learnerId, Long courseId) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "courseId", courseId
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long createInstructor(String token, String code, String name, String phone, List<String> skills) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/instructors")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "employeeCode", code,
                                "fullName", name,
                                "phone", phone,
                                "experienceYears", 4,
                                "skills", skills
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private void addAvailability(String token, Long instructorId, String day, String start, String end) throws Exception {
        mockMvc.perform(post("/api/instructors/" + instructorId + "/availability")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "dayOfWeek", day,
                                "startTime", start,
                                "endTime", end
                        ))))
                .andExpect(status().isCreated());
    }

    private Long createVehicle(String token, String number, String model, String type) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/vehicles")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleNumber", number,
                                "model", model,
                                "vehicleType", type,
                                "fuelType", "PETROL"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private User createTestUser(String fullName, String email, Role role) {
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode("TestPass123!"));
        user.setRole(role);
        user.setActive(true);
        return userRepository.save(user);
    }

    private String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "TestPass123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    private String randomPhone() {
        long tail = Math.abs(UUID.randomUUID().getMostSignificantBits()) % 900_000_000L + 100_000_000L;
        return "9" + tail;
    }
}
