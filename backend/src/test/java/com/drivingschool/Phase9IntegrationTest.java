package com.drivingschool;

import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Course;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.Instructor;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonProgress;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.AttendanceStatus;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.FraudAlertRepository;
import com.drivingschool.repository.InstructorRepository;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.LessonProgressRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.repository.VehicleRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Phase9IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private LearnerRepository learnerRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private InstructorRepository instructorRepository;
    @Autowired private VehicleRepository vehicleRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private LessonProgressRepository progressRepository;
    @Autowired private FraudAlertRepository alertRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private String ownerToken;
    private String staffToken;
    private String instructorToken;
    private String learner1Token;

    private Learner learner1;
    private Learner learner2;
    private Enrollment enrollment1;
    private Enrollment enrollment2;
    private Instructor instructor;
    private Vehicle vehicle;
    private LocalDate nextMonday;

    @BeforeEach
    void setUp() throws Exception {
        createTestUser("P9 Owner", "p9.owner@driveeaze.test", Role.OWNER);
        createTestUser("P9 Staff", "p9.staff@driveeaze.test", Role.STAFF);
        User instUser = createTestUser("P9 Inst", "p9.inst@driveeaze.test", Role.INSTRUCTOR);
        User l1User = createTestUser("P9 Arjun", "p9.arjun@driveeaze.test", Role.LEARNER);
        User l2User = createTestUser("P9 Meera", "p9.meera@driveeaze.test", Role.LEARNER);

        ownerToken = login("p9.owner@driveeaze.test");
        staffToken = login("p9.staff@driveeaze.test");
        instructorToken = login("p9.inst@driveeaze.test");
        learner1Token = login("p9.arjun@driveeaze.test");

        Long instId = createInstructor(instUser.getId());
        nextMonday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY));
        createAvailability(instId, "MONDAY", "06:00", "20:00");
        Long carId = createVehicle();

        Long l1Id = createLearner(l1User.getId(), "P9 Arjun", "p9.arjun@driveeaze.test", "9911001001");
        Long l2Id = createLearner(l2User.getId(), "P9 Meera", "p9.meera@driveeaze.test", "9911001002");

        Course carCourse = courseRepository.findAll().stream()
                .filter(c -> "CAR".equalsIgnoreCase(c.getVehicleType()) && c.getTotalLessons() >= 10)
                .findFirst()
                .orElseThrow();

        Long en1Id = createEnrollment(l1Id, carCourse.getId(), carCourse.getPrice().doubleValue());
        Long en2Id = createEnrollment(l2Id, carCourse.getId(), carCourse.getPrice().doubleValue());

        learner1 = learnerRepository.findById(l1Id).orElseThrow();
        learner2 = learnerRepository.findById(l2Id).orElseThrow();
        enrollment1 = enrollmentRepository.findById(en1Id).orElseThrow();
        enrollment2 = enrollmentRepository.findById(en2Id).orElseThrow();
        instructor = instructorRepository.findById(instId).orElseThrow();
        vehicle = vehicleRepository.findById(carId).orElseThrow();
    }

    @Test
    void fraudRulesDuplicatePreventionWorkflowPrivacyAndAuthorizationWork() throws Exception {
        LocalDate scanDate = LocalDate.now();

        // Rule 1 (6 completed lessons same day -> alert) vs Rule 2 (3 completed lessons -> NO TOO_MANY_LESSONS alert)
        for (int i = 0; i < 6; i++) {
            Lesson l = saveCompletedLessonWithProgress(learner1, enrollment1, scanDate, LocalTime.of(7 + i, 0));
            Assertions.assertNotNull(l.getId());
        }
        for (int i = 0; i < 3; i++) {
            saveCompletedLessonWithProgress(learner2, enrollment2, scanDate, LocalTime.of(7 + i, 0));
        }

        // Rule 3: Overlapping lessons for learner2
        saveRawLesson(learner2, enrollment2, scanDate, LocalTime.of(15, 0), LocalTime.of(15, 45), LessonStatus.SCHEDULED);
        saveRawLesson(learner2, enrollment2, scanDate, LocalTime.of(15, 30), LocalTime.of(16, 15), LessonStatus.SCHEDULED);

        // Rule 4: Completed lesson without progress for learner1 on another day
        saveRawLesson(learner1, enrollment1, scanDate.minusDays(1), LocalTime.of(11, 0), LocalTime.of(11, 45), LessonStatus.COMPLETED);

        // Run scan twice -> duplicate prevention avoids recreating open alerts
        mockMvc.perform(post("/api/fraud-alerts/scan")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Fraud scan completed")))
                .andExpect(jsonPath("$.alertsCreated", is(3)));

        mockMvc.perform(post("/api/fraud-alerts/scan")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.alertsCreated", is(0)));

        // Verify learner2 did NOT trigger TOO_MANY_LESSONS
        Assertions.assertTrue(alertRepository.findAll().stream()
                .noneMatch(a -> a.getLearner().getId().equals(learner2.getId())
                        && a.getType().name().equals("TOO_MANY_LESSONS")));

        // Rule 5: Modify same lesson 5 times -> SUSPICIOUS_MODIFICATION alert created automatically
        MvcResult bookRes = mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1.getId(),
                                "enrollmentId", enrollment1.getId(),
                                "instructorId", instructor.getId(),
                                "vehicleId", vehicle.getId(),
                                "lessonDate", nextMonday.toString(),
                                "startTime", "18:00",
                                "pickupRequired", false
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long modLessonId = objectMapper.readTree(bookRes.getResponse().getContentAsString()).get("id").asLong();

        for (int m = 1; m <= 5; m++) {
            mockMvc.perform(put("/api/lessons/" + modLessonId)
                            .header("Authorization", "Bearer " + staffToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"pickupRequired\":false,\"notes\":\"Edit #" + m + "\"}"))
                    .andExpect(status().isOk());
        }

        // Verify all 4 alert types exist
        MvcResult listRes = mockMvc.perform(get("/api/fraud-alerts")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].type", hasItem("TOO_MANY_LESSONS")))
                .andExpect(jsonPath("$[*].type", hasItem("OVERLAPPING_LESSONS")))
                .andExpect(jsonPath("$[*].type", hasItem("MISSING_PROGRESS")))
                .andExpect(jsonPath("$[*].type", hasItem("SUSPICIOUS_MODIFICATION")))
                .andReturn();

        JsonNode alerts = objectMapper.readTree(listRes.getResponse().getContentAsString());
        Long alert1Id = alerts.get(0).get("id").asLong();
        Long alert2Id = alerts.get(1).get("id").asLong();

        // OPEN -> REVIEWED -> RESOLVED
        mockMvc.perform(patch("/api/fraud-alerts/" + alert1Id + "/review")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("REVIEWED")));

        mockMvc.perform(patch("/api/fraud-alerts/" + alert1Id + "/resolve")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RESOLVED")))
                .andExpect(jsonPath("$.resolvedAt", notNullValue()));

        // Already resolved -> cannot dismiss or re-resolve (400)
        mockMvc.perform(patch("/api/fraud-alerts/" + alert1Id + "/dismiss")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isBadRequest());

        // OPEN -> REVIEWED -> DISMISSED
        mockMvc.perform(patch("/api/fraud-alerts/" + alert2Id + "/review")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/fraud-alerts/" + alert2Id + "/dismiss")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("DISMISSED")));

        // Authorization: Learner blocked from fraud alerts; Instructor blocked from scan/resolve
        mockMvc.perform(get("/api/fraud-alerts")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/fraud-alerts/scan")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/fraud-alerts/scan")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/fraud-alerts")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", greaterThan(0)));

        // Privacy: Public share link for learner1 must NOT expose any fraud warning data
        MvcResult shareRes = mockMvc.perform(post("/api/learners/" + learner1.getId() + "/progress-share")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isCreated())
                .andReturn();
        String shareToken = objectMapper.readTree(shareRes.getResponse().getContentAsString()).get("token").asText();

        String publicBody = mockMvc.perform(get("/api/shared/progress/" + shareToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        Assertions.assertFalse(publicBody.contains("TOO_MANY_LESSONS"));
        Assertions.assertFalse(publicBody.contains("MISSING_PROGRESS"));
        Assertions.assertFalse(publicBody.contains("SUSPICIOUS_MODIFICATION"));
    }

    private Lesson saveCompletedLessonWithProgress(
            Learner learner,
            Enrollment enrollment,
            LocalDate date,
            LocalTime start
    ) {
        Lesson lesson = saveRawLesson(learner, enrollment, date, start, start.plusMinutes(45), LessonStatus.COMPLETED);
        LessonProgress progress = new LessonProgress();
        progress.setLesson(lesson);
        progress.setLearner(learner);
        progress.setInstructor(instructor);
        progress.setPerformanceRating(4);
        progress.setAttendanceStatus(AttendanceStatus.PRESENT);
        progress.setInstructorComment("Completed");
        progressRepository.save(progress);
        return lesson;
    }

    private Lesson saveRawLesson(
            Learner learner,
            Enrollment enrollment,
            LocalDate date,
            LocalTime start,
            LocalTime end,
            LessonStatus status
    ) {
        Lesson lesson = new Lesson();
        lesson.setLearner(learner);
        lesson.setEnrollment(enrollment);
        lesson.setInstructor(instructor);
        lesson.setVehicle(vehicle);
        lesson.setLessonDate(date);
        lesson.setStartTime(start);
        lesson.setEndTime(end);
        lesson.setDurationMinutes(45);
        lesson.setStatus(status);
        lesson.setPickupRequired(false);
        return lessonRepository.save(lesson);
    }

    private User createTestUser(String fullName, String email, Role role) {
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone("990000" + Math.abs(email.hashCode() % 10000));
        user.setPasswordHash(passwordEncoder.encode("Password@123"));
        user.setRole(role);
        user.setActive(true);
        return userRepository.save(user);
    }

    private String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "Password@123"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }

    private Long createInstructor(Long userId) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/instructors")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "employeeCode", "P9-I1",
                                "fullName", "P9 Inst",
                                "phone", "9900001001",
                                "experienceYears", 5,
                                "preferredShift", "MORNING",
                                "skills", List.of("CAR")
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private void createAvailability(Long instructorId, String day, String start, String end) throws Exception {
        mockMvc.perform(post("/api/instructors/" + instructorId + "/availability")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "dayOfWeek", day,
                                "startTime", start,
                                "endTime", end
                        ))))
                .andExpect(status().isCreated());
    }

    private Long createVehicle() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/vehicles")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleNumber", "MH99P9001",
                                "model", "Maruti Swift Dual",
                                "vehicleType", "CAR",
                                "fuelType", "PETROL"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long createLearner(Long userId, String name, String email, String phone) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "fullName", name,
                                "email", email,
                                "phone", phone,
                                "vehiclePreference", "CAR"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long createEnrollment(Long learnerId, Long courseId, double agreedFee) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "courseId", courseId,
                                "agreedFee", agreedFee,
                                "startDate", LocalDate.now().toString()
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }
}
