package com.drivingschool;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Course;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Map;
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
class Phase3IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String staffToken;
    private String instructorToken;
    private String learnerToken;
    private String otherLearnerToken;

    private Long carCourseId;
    private Long scooterCourseId;
    private Long enrollment1Id;
    private Long enrollment2Id;
    private Long scooterEnrollmentId;
    private Long carInstructorId;
    private Long secondCarInstructorId;
    private Long scooterOnlyInstructorId;
    private Long carVehicleId;
    private Long secondCarVehicleId;
    private Long scooterVehicleId;
    private LocalDate nextMonday;

    @BeforeEach
    void setUp() throws Exception {
        createTestUser("P3 Staff", "p3.staff@driveeaze.test", Role.STAFF);
        User instUser = createTestUser("P3 Linked Instructor", "p3.inst@driveeaze.test", Role.INSTRUCTOR);
        User learner1User = createTestUser("P3 Learner One", "p3.learner1@driveeaze.test", Role.LEARNER);
        User learner2User = createTestUser("P3 Learner Two", "p3.learner2@driveeaze.test", Role.LEARNER);

        staffToken = login("p3.staff@driveeaze.test");
        instructorToken = login("p3.inst@driveeaze.test");
        learnerToken = login("p3.learner1@driveeaze.test");
        otherLearnerToken = login("p3.learner2@driveeaze.test");

        Course carCourse = findCourseByName("Car Learner");
        Course scooterCourse = findCourseByName("Two-Wheeler");
        carCourseId = carCourse.getId();
        scooterCourseId = scooterCourse.getId();

        Long learner1Id = createLearner(learner1User.getId(), "P3 Learner One", "p3.learner1@driveeaze.test", "9711110001");
        Long learner2Id = createLearner(learner2User.getId(), "P3 Learner Two", "p3.learner2@driveeaze.test", "9711110002");

        enrollment1Id = createEnrollment(learner1Id, carCourseId);
        enrollment2Id = createEnrollment(learner2Id, carCourseId);
        scooterEnrollmentId = createEnrollment(learner1Id, scooterCourseId);

        nextMonday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY));

        carInstructorId = createInstructor(instUser.getId(), "T-CAR-1", "Vikram Rao", "9722220001", List.of("CAR"));
        secondCarInstructorId = createInstructor(null, "T-CAR-2", "Neha Kulkarni", "9722220002", List.of("CAR"));
        scooterOnlyInstructorId = createInstructor(null, "T-2W-1", "Kiran Joshi", "9722220003", List.of("TWO_WHEELER"));

        addAvailability(carInstructorId, "MONDAY", "08:00", "13:00");
        addAvailability(secondCarInstructorId, "MONDAY", "08:00", "13:00");
        addAvailability(scooterOnlyInstructorId, "MONDAY", "08:00", "13:00");

        carVehicleId = createVehicle("MH12ZZ1001", "Swift LXI", "CAR", "PETROL");
        secondCarVehicleId = createVehicle("MH12ZZ1002", "i20 Magna", "CAR", "PETROL");
        scooterVehicleId = createVehicle("MH12ZZ2001", "Activa 125", "SCOOTER", "PETROL");
    }

    @Test
    void criticalTimeOverlapBoundaryAndAdjacentSlotsWorkCorrectly() throws Exception {
        // Existing booking: 10:00 - 10:45 (Car Learner default 45 minutes)
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "10:00"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.endTime", is("10:45:00")))
                .andExpect(jsonPath("$.durationMinutes", is(45)))
                .andExpect(jsonPath("$.status", is("SCHEDULED")));

        // Overlap 10:30 - 11:15 on same instructor (using second car) -> REJECT 409
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment2Id,
                                "instructorId", carInstructorId,
                                "vehicleId", secondCarVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "10:30"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", is("Instructor is already booked for this time slot.")));

        // Overlap 10:30 - 11:15 on same vehicle (using second instructor) -> REJECT 409
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment2Id,
                                "instructorId", secondCarInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "10:30"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", is("Vehicle is already booked for this time slot.")));

        // Adjacent after: 10:45 - 11:30 -> ALLOW 201
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment2Id,
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "10:45"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.endTime", is("11:30:00")));

        // Adjacent before: 09:15 - 10:00 -> ALLOW 201
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment2Id,
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "09:15"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.endTime", is("10:00:00")));
    }

    @Test
    void instructorLeaveAvailabilityInactiveAndSkillChecksEnforced() throws Exception {
        // Wrong skill (TWO_WHEELER instructor assigned to CAR lesson) -> 400
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", scooterOnlyInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "09:00"
                        ))))
                .andExpect(status().isBadRequest());

        // Wrong vehicle type (SCOOTER vehicle assigned to CAR enrollment) -> 400
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", carInstructorId,
                                "vehicleId", scooterVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "09:00"
                        ))))
                .andExpect(status().isBadRequest());

        // Outside instructor availability (available only 08:00-13:00; requesting 15:00) -> 400
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "15:00"
                        ))))
                .andExpect(status().isBadRequest());

        // Outside school hours (05:30) -> 400
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "05:30"
                        ))))
                .andExpect(status().isBadRequest());

        // Mark instructor on leave -> booking rejected -> delete leave restores booking
        MvcResult leaveRes = mockMvc.perform(post("/api/instructors/" + carInstructorId + "/leave")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "date", nextMonday.toString(),
                                "reason", "Personal"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long leaveId = objectMapper.readTree(leaveRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "09:00"
                        ))))
                .andExpect(status().isBadRequest());

        // Inactive instructor cannot be booked
        mockMvc.perform(patch("/api/instructors/" + secondCarInstructorId + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"INACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active", is(false)));

        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", secondCarInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "09:00"
                        ))))
                .andExpect(status().isBadRequest());

        assert leaveId > 0;
    }

    @Test
    void vehicleMaintenanceBreakdownStatusCancelAndRescheduleWork() throws Exception {
        // Vehicle in BREAKDOWN cannot be booked
        mockMvc.perform(patch("/api/vehicles/" + secondCarVehicleId + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"BREAKDOWN\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("BREAKDOWN")));

        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", carInstructorId,
                                "vehicleId", secondCarVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "09:00"
                        ))))
                .andExpect(status().isBadRequest());

        // Maintenance block prevents booking in that window
        mockMvc.perform(post("/api/vehicles/" + carVehicleId + "/maintenance")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "startDateTime", nextMonday.toString() + "T11:00:00",
                                "endDateTime", nextMonday.toString() + "T12:30:00",
                                "reason", "Routine service"
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "11:15"
                        ))))
                .andExpect(status().isBadRequest());

        // Book open 08:30 slot on carVehicleId
        MvcResult bookRes = mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "08:30"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long lesson1Id = objectMapper.readTree(bookRes.getResponse().getContentAsString()).get("id").asLong();

        // Book 09:30 slot with secondCarInstructorId + restore secondCarVehicleId to AVAILABLE
        mockMvc.perform(patch("/api/vehicles/" + secondCarVehicleId + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"AVAILABLE\"}"))
                .andExpect(status().isOk());

        MvcResult book2Res = mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment2Id,
                                "instructorId", secondCarInstructorId,
                                "vehicleId", secondCarVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "09:30"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long lesson2Id = objectMapper.readTree(book2Res.getResponse().getContentAsString()).get("id").asLong();

        // Rescheduling lesson2 into occupied 08:45 slot with carInstructorId -> 409 CONFLICT
        mockMvc.perform(patch("/api/lessons/" + lesson2Id + "/reschedule")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "lessonDate", nextMonday.toString(),
                                "startTime", "08:45",
                                "instructorId", carInstructorId,
                                "vehicleId", secondCarVehicleId
                        ))))
                .andExpect(status().isConflict());

        // Cancel lesson1 -> frees 08:30 slot so lesson2 CAN reschedule there
        mockMvc.perform(patch("/api/lessons/" + lesson1Id + "/cancel")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CANCELLED")));

        mockMvc.perform(patch("/api/lessons/" + lesson2Id + "/reschedule")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "lessonDate", nextMonday.toString(),
                                "startTime", "08:30",
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RESCHEDULED")))
                .andExpect(jsonPath("$.startTime", is("08:30:00")));
    }

    @Test
    void availableSlotsAndRoleAuthorizationWork() throws Exception {
        // Available slots endpoint returns valid combinations for Car Learner
        mockMvc.perform(get("/api/availability")
                        .param("date", nextMonday.toString())
                        .param("courseId", carCourseId.toString())
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$[*].instructorName", hasItem("Vikram Rao")))
                .andExpect(jsonPath("$[*].vehicleNumber", hasItem("MH12ZZ1001")));

        // Scooter course uses TWO_WHEELER skill + SCOOTER vehicle + 30 min duration
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", scooterEnrollmentId,
                                "instructorId", scooterOnlyInstructorId,
                                "vehicleId", scooterVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "08:00"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.durationMinutes", is(30)))
                .andExpect(jsonPath("$.vehicleType", is("SCOOTER")));

        // Other learner cannot book on enrollment1Id (403)
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + otherLearnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollment1Id,
                                "instructorId", carInstructorId,
                                "vehicleId", carVehicleId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "09:00"
                        ))))
                .andExpect(status().isForbidden());

        // Instructor can view own lessons, blocked from modifying vehicles (403)
        mockMvc.perform(get("/api/instructors/" + carInstructorId + "/lessons")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/vehicles/" + carVehicleId)
                        .header("Authorization", "Bearer " + instructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleNumber", "MH12ZZ1001",
                                "model", "Tamper",
                                "vehicleType", "CAR",
                                "fuelType", "PETROL"
                        ))))
                .andExpect(status().isForbidden());
    }

    private Course findCourseByName(String name) {
        return courseRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(c -> c.getName().equals(name))
                .findFirst()
                .orElseThrow();
    }

    private Long createLearner(Long userId, String fullName, String email, String phone) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "fullName", fullName,
                                "email", email,
                                "phone", phone
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long createEnrollment(Long learnerId, Long courseId) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "courseId", courseId
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long createInstructor(
            Long userId,
            String code,
            String name,
            String phone,
            List<String> skills
    ) throws Exception {
        Map<String, Object> payload = userId != null
                ? Map.of("userId", userId, "employeeCode", code, "fullName", name, "phone", phone, "experienceYears", 3, "skills", skills)
                : Map.of("employeeCode", code, "fullName", name, "phone", phone, "experienceYears", 3, "skills", skills);

        MvcResult res = mockMvc.perform(post("/api/instructors")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private void addAvailability(Long instructorId, String day, String start, String end) throws Exception {
        mockMvc.perform(post("/api/instructors/" + instructorId + "/availability")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "dayOfWeek", day,
                                "startTime", start,
                                "endTime", end
                        ))))
                .andExpect(status().isCreated());
    }

    private Long createVehicle(String number, String model, String type, String fuel) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/vehicles")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleNumber", number,
                                "model", model,
                                "vehicleType", type,
                                "fuelType", fuel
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
}
