package com.drivingschool;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Course;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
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
class Phase4IntegrationTest {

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
    private PasswordEncoder passwordEncoder;

    private String ownerToken;
    private String staffToken;
    private String assignedInstructorToken;
    private String otherInstructorToken;
    private String learnerToken;

    private Long primaryInstructorId;
    private Long secondInstructorId;
    private Long enrollment1Id;
    private Long enrollment2Id;
    private Long brokenCandidateVehicleId;
    private Long validReplacementCarId;
    private Long busyCarId;
    private Long maintenanceCarId;
    private Long inactiveCarId;
    private Long scooterVehicleId;
    private LocalDate nextMonday;

    @BeforeEach
    void setUp() throws Exception {
        createTestUser("P4 Owner", "p4.owner@driveeaze.test", Role.OWNER);
        createTestUser("P4 Staff", "p4.staff@driveeaze.test", Role.STAFF);
        User instUser1 = createTestUser("P4 Inst 1", "p4.inst1@driveeaze.test", Role.INSTRUCTOR);
        User instUser2 = createTestUser("P4 Inst 2", "p4.inst2@driveeaze.test", Role.INSTRUCTOR);
        User learner1User = createTestUser("P4 Rahul", "p4.rahul@driveeaze.test", Role.LEARNER);
        User learner2User = createTestUser("P4 Sneha", "p4.sneha@driveeaze.test", Role.LEARNER);

        ownerToken = login("p4.owner@driveeaze.test");
        staffToken = login("p4.staff@driveeaze.test");
        assignedInstructorToken = login("p4.inst1@driveeaze.test");
        otherInstructorToken = login("p4.inst2@driveeaze.test");
        learnerToken = login("p4.rahul@driveeaze.test");

        Course carCourse = courseRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(c -> c.getName().equals("Car Learner"))
                .findFirst()
                .orElseThrow();

        Long learner1Id = createLearner(learner1User.getId(), "Rahul Sharma", "p4.rahul@driveeaze.test", "9611110001");
        Long learner2Id = createLearner(learner2User.getId(), "Sneha Patil", "p4.sneha@driveeaze.test", "9611110002");

        enrollment1Id = createEnrollment(learner1Id, carCourse.getId());
        enrollment2Id = createEnrollment(learner2Id, carCourse.getId());

        nextMonday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY));

        primaryInstructorId = createInstructor(instUser1.getId(), "P4-INST-1", "Amit P4", "9622220001", List.of("CAR"));
        secondInstructorId = createInstructor(instUser2.getId(), "P4-INST-2", "Meena P4", "9622220002", List.of("CAR"));
        addAvailability(primaryInstructorId, "MONDAY", "06:00", "20:00");
        addAvailability(secondInstructorId, "MONDAY", "06:00", "20:00");

        brokenCandidateVehicleId = createVehicle("MH12BK0007", "Car 7", "CAR");
        validReplacementCarId = createVehicle("MH12RP0004", "Car 4", "CAR");
        busyCarId = createVehicle("MH12BZ0008", "Busy Car", "CAR");
        maintenanceCarId = createVehicle("MH12MT0009", "Maint Car", "CAR");
        inactiveCarId = createVehicle("MH12IN0010", "Inactive Car", "CAR");
        scooterVehicleId = createVehicle("MH12SC0011", "Scooter 11", "SCOOTER");

        // Mark inactiveCarId as INACTIVE
        mockMvc.perform(patch("/api/vehicles/" + inactiveCarId + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"INACTIVE\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void fullBreakdownAffectedLessonsCandidatesReplacementHistoryNotificationAndAuditWork() throws Exception {
        // 1. Schedule future lesson on Car 7 at 07:00-07:45
        Long futureLessonId = scheduleLesson(enrollment1Id, primaryInstructorId, brokenCandidateVehicleId, nextMonday, "07:00");

        // Also create a completed lesson and a cancelled lesson on Car 7 -> should be ignored in affected lessons
        Long completedLessonId = scheduleLesson(enrollment2Id, secondInstructorId, brokenCandidateVehicleId, nextMonday, "08:00");
        Lesson completedLesson = lessonRepository.findById(completedLessonId).orElseThrow();
        completedLesson.setStatus(LessonStatus.COMPLETED);
        lessonRepository.save(completedLesson);

        Long cancelledLessonId = scheduleLesson(enrollment2Id, secondInstructorId, brokenCandidateVehicleId, nextMonday, "09:00");
        mockMvc.perform(patch("/api/lessons/" + cancelledLessonId + "/cancel")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk());

        // Busy Car has an overlapping lesson at 07:00-07:45
        scheduleLesson(enrollment2Id, secondInstructorId, busyCarId, nextMonday, "07:00");

        // Maint Car has maintenance covering 07:00-07:45
        mockMvc.perform(post("/api/vehicles/" + maintenanceCarId + "/maintenance")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "startDateTime", nextMonday.toString() + "T06:30:00",
                                "endDateTime", nextMonday.toString() + "T08:30:00",
                                "reason", "Brake pad replacement"
                        ))))
                .andExpect(status().isCreated());

        // Unassigned instructor cannot report breakdown for Car 7 (403); Learner also rejected (403)
        mockMvc.perform(post("/api/vehicles/" + brokenCandidateVehicleId + "/breakdown")
                        .header("Authorization", "Bearer " + otherInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Engine overheat\",\"severity\":\"HIGH\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/vehicles/" + brokenCandidateVehicleId + "/breakdown")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Engine overheat\",\"severity\":\"HIGH\"}"))
                .andExpect(status().isForbidden());

        // Assigned instructor reports breakdown -> Car 7 becomes BREAKDOWN and only futureLessonId is affected
        MvcResult bdRes = mockMvc.perform(post("/api/vehicles/" + brokenCandidateVehicleId + "/breakdown")
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Engine not starting\",\"severity\":\"HIGH\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.vehicleStatus", is("BREAKDOWN")))
                .andExpect(jsonPath("$.breakdown.status", is("OPEN")))
                .andExpect(jsonPath("$.affectedLessonsCount", is(1)))
                .andExpect(jsonPath("$.affectedLessons[0].lessonId", is(futureLessonId.intValue())))
                .andReturn();
        Long breakdownId = objectMapper.readTree(bdRes.getResponse().getContentAsString())
                .get("breakdown").get("id").asLong();

        // Duplicate unresolved breakdown rejected (409)
        mockMvc.perform(post("/api/vehicles/" + brokenCandidateVehicleId + "/breakdown")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Second report\",\"severity\":\"LOW\"}"))
                .andExpect(status().isConflict());

        // Affected lessons endpoint matches
        mockMvc.perform(get("/api/vehicles/" + brokenCandidateVehicleId + "/affected-lessons")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", is(1)))
                .andExpect(jsonPath("$[0].lessonId", is(futureLessonId.intValue())));

        // Replacement candidates: includes Car 4; excludes Scooter, Broken Car 7, Busy Car, Maint Car, Inactive Car
        mockMvc.perform(get("/api/lessons/" + futureLessonId + "/replacement-vehicles")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].vehicleNumber", hasItem("MH12RP0004")))
                .andExpect(jsonPath("$[*].vehicleNumber", not(hasItem("MH12BK0007"))))
                .andExpect(jsonPath("$[*].vehicleNumber", not(hasItem("MH12BZ0008"))))
                .andExpect(jsonPath("$[*].vehicleNumber", not(hasItem("MH12MT0009"))))
                .andExpect(jsonPath("$[*].vehicleNumber", not(hasItem("MH12IN0010"))))
                .andExpect(jsonPath("$[*].vehicleNumber", not(hasItem("MH12SC0011"))));

        // Invalid replacements fail cleanly without modifying lesson
        mockMvc.perform(post("/api/lessons/" + futureLessonId + "/replace-vehicle")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "replacementVehicleId", busyCarId,
                                "reason", "Attempt booked vehicle"
                        ))))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/lessons/" + futureLessonId + "/replace-vehicle")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "replacementVehicleId", scooterVehicleId,
                                "reason", "Attempt wrong type"
                        ))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/lessons/" + futureLessonId + "/replace-vehicle")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "replacementVehicleId", inactiveCarId,
                                "reason", "Attempt inactive vehicle"
                        ))))
                .andExpect(status().isBadRequest());

        // Valid replacement with Car 4 succeeds while keeping instructor & time unchanged
        mockMvc.perform(post("/api/lessons/" + futureLessonId + "/replace-vehicle")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "replacementVehicleId", validReplacementCarId,
                                "reason", "Original vehicle breakdown"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lesson.vehicleId", is(validReplacementCarId.intValue())))
                .andExpect(jsonPath("$.lesson.instructorId", is(primaryInstructorId.intValue())))
                .andExpect(jsonPath("$.lesson.startTime", is("07:00:00")))
                .andExpect(jsonPath("$.history.oldVehicleNumber", is("MH12BK0007")))
                .andExpect(jsonPath("$.history.newVehicleNumber", is("MH12RP0004")));

        // Learner sees updated vehicle & vehicle-change history & notification
        mockMvc.perform(get("/api/lessons/" + futureLessonId)
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vehicleNumber", is("MH12RP0004")));

        mockMvc.perform(get("/api/lessons/" + futureLessonId + "/vehicle-history")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", is(1)))
                .andExpect(jsonPath("$[0].oldVehicleNumber", is("MH12BK0007")))
                .andExpect(jsonPath("$[0].reason", is("Original vehicle breakdown")));

        mockMvc.perform(get("/api/notifications/me")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].notificationType", is("VEHICLE_REPLACED")))
                .andExpect(jsonPath("$[0].message", containsString("MH12BK0007")))
                .andExpect(jsonPath("$[0].message", containsString("MH12RP0004")));

        // Audit logs recorded for lesson replacement
        mockMvc.perform(get("/api/lessons/" + futureLessonId + "/audit-logs")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].action", is("VEHICLE_REPLACED")));

        // Vehicle cannot jump directly BREAKDOWN -> BOOKED
        mockMvc.perform(patch("/api/vehicles/" + brokenCandidateVehicleId + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"BOOKED\"}"))
                .andExpect(status().isBadRequest());

        // Resolve breakdown restores Car 7 to AVAILABLE and preserves breakdown history
        mockMvc.perform(patch("/api/vehicles/" + brokenCandidateVehicleId + "/breakdown/" + breakdownId + "/resolve")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RESOLVED")));

        mockMvc.perform(get("/api/vehicles/" + brokenCandidateVehicleId)
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("AVAILABLE")));

        mockMvc.perform(get("/api/vehicles/" + brokenCandidateVehicleId + "/breakdowns")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", is(1)));
    }

    @Test
    void noReplacementFallbackAndResolutionUnderActiveMaintenanceWorkSafely() throws Exception {
        Long lessonId = scheduleLesson(enrollment1Id, primaryInstructorId, brokenCandidateVehicleId, nextMonday, "10:00");

        // Mark replacement unavailable fallback
        mockMvc.perform(post("/api/lessons/" + lessonId + "/mark-replacement-unavailable")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"No compatible vehicle available\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RESCHEDULED")))
                .andExpect(jsonPath("$.notes", containsString("No compatible vehicle available")));

        // Report breakdown + add active maintenance overlapping right now -> resolve must NOT blindly set AVAILABLE
        MvcResult bdRes = mockMvc.perform(post("/api/vehicles/" + brokenCandidateVehicleId + "/breakdown")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Clutch failure\",\"severity\":\"HIGH\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        Long breakdownId = objectMapper.readTree(bdRes.getResponse().getContentAsString())
                .get("breakdown").get("id").asLong();

        LocalDateTime now = LocalDateTime.now(com.drivingschool.util.SchedulingRules.SCHOOL_ZONE);
        mockMvc.perform(post("/api/vehicles/" + brokenCandidateVehicleId + "/maintenance")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "startDateTime", now.minusHours(1).toString(),
                                "endDateTime", now.plusHours(2).toString(),
                                "reason", "Clutch replacement in garage"
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/vehicles/" + brokenCandidateVehicleId + "/breakdown/" + breakdownId + "/resolve")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RESOLVED")));

        mockMvc.perform(get("/api/vehicles/" + brokenCandidateVehicleId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("MAINTENANCE")));
    }

    private Long scheduleLesson(
            Long enrollmentId,
            Long instructorId,
            Long vehicleId,
            LocalDate date,
            String startTime
    ) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "enrollmentId", enrollmentId,
                                "instructorId", instructorId,
                                "vehicleId", vehicleId,
                                "lessonDate", date.toString(),
                                "startTime", startTime
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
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
        MvcResult res = mockMvc.perform(post("/api/instructors")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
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

    private Long createVehicle(String number, String model, String type) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/vehicles")
                        .header("Authorization", "Bearer " + staffToken)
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
}
