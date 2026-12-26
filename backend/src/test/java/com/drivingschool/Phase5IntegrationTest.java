package com.drivingschool;

import static org.hamcrest.Matchers.closeTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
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
import com.drivingschool.repository.LearnerSkillProgressRepository;
import com.drivingschool.repository.LessonProgressRepository;
import com.drivingschool.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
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
class Phase5IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonProgressRepository lessonProgressRepository;

    @Autowired
    private LearnerSkillProgressRepository learnerSkillProgressRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String ownerToken;
    private String staffToken;
    private String assignedInstructorToken;
    private String otherInstructorToken;
    private String learner1Token;
    private String learner2Token;

    private Long learner1Id;
    private Long learner2Id;
    private Long enrollment1Id;
    private Long lesson1Id;
    private Long lesson2Id;

    @BeforeEach
    void setUp() throws Exception {
        createTestUser("P5 Owner", "p5.owner@driveeaze.test", Role.OWNER);
        createTestUser("P5 Staff", "p5.staff@driveeaze.test", Role.STAFF);
        User instUser1 = createTestUser("P5 Inst 1", "p5.inst1@driveeaze.test", Role.INSTRUCTOR);
        User instUser2 = createTestUser("P5 Inst 2", "p5.inst2@driveeaze.test", Role.INSTRUCTOR);
        User learner1User = createTestUser("P5 Rahul", "p5.rahul@driveeaze.test", Role.LEARNER);
        User learner2User = createTestUser("P5 Sneha", "p5.sneha@driveeaze.test", Role.LEARNER);

        ownerToken = login("p5.owner@driveeaze.test");
        staffToken = login("p5.staff@driveeaze.test");
        assignedInstructorToken = login("p5.inst1@driveeaze.test");
        otherInstructorToken = login("p5.inst2@driveeaze.test");
        learner1Token = login("p5.rahul@driveeaze.test");
        learner2Token = login("p5.sneha@driveeaze.test");

        Long inst1Id = createInstructor(instUser1.getId(), "P5-I1", "P5 Inst 1", "9500001001", List.of("CAR"));
        createInstructor(instUser2.getId(), "P5-I2", "P5 Inst 2", "9500001002", List.of("CAR"));

        LocalDate nextMonday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY));
        createAvailability(inst1Id, "MONDAY", "06:00", "20:00");

        Long carId = createVehicle("MH55P5001", "Maruti Swift Dual", "CAR");

        learner1Id = createLearner(learner1User.getId(), "P5 Rahul", "p5.rahul@driveeaze.test", "9511001001", "CAR");
        learner2Id = createLearner(learner2User.getId(), "P5 Sneha", "p5.sneha@driveeaze.test", "9511001002", "CAR");

        Course carCourse = courseRepository.findAll().stream()
                .filter(c -> "CAR".equalsIgnoreCase(c.getVehicleType()) && c.getTotalLessons() >= 10)
                .findFirst()
                .orElseThrow();

        enrollment1Id = createEnrollment(learner1Id, carCourse.getId(), carCourse.getPrice().doubleValue());
        Long enrollment2Id = createEnrollment(learner2Id, carCourse.getId(), carCourse.getPrice().doubleValue());

        lesson1Id = createLesson(learner1Id, enrollment1Id, inst1Id, carId, nextMonday, "07:00");
        lesson2Id = createLesson(learner1Id, enrollment1Id, inst1Id, carId, nextMonday, "09:00");
        // Enroll learner2 separately without assigning inst1 or inst2 to verify isolation
        createEnrollmentCheckOnly(enrollment2Id);
    }

    @Test
    void skillCatalogContainsSeededCarAndTwoWheelerSkills() throws Exception {
        mockMvc.perform(get("/api/skills")
                        .param("vehicleType", "CAR")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(11)))
                .andExpect(jsonPath("$[*].name", hasItem("Clutch Control")))
                .andExpect(jsonPath("$[*].name", hasItem("Reverse Parking")));

        mockMvc.perform(get("/api/skills")
                        .param("vehicleType", "TWO_WHEELER")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(8)))
                .andExpect(jsonPath("$[*].name", hasItem("Balance")));
    }

    @Test
    void assignedInstructorRecordsProgressCompletesLessonUpdatesEnrollmentAndMatchedSkillsOnly() throws Exception {
        String payload = objectMapper.writeValueAsString(Map.of(
                "performanceRating", 4,
                "attendanceStatus", "PRESENT",
                "practicedTopics", List.of("Clutch Control", "Gear Shifting"),
                "improvementAreas", List.of("Smooth clutch release on uphill"),
                "instructorComment", "Strong steering and calm awareness."
        ));

        mockMvc.perform(post("/api/lessons/" + lesson1Id + "/progress")
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.lessonId", is(lesson1Id.intValue())))
                .andExpect(jsonPath("$.performanceRating", is(4)))
                .andExpect(jsonPath("$.attendanceStatus", is("PRESENT")))
                .andExpect(jsonPath("$.practicedTopics", hasItem("Clutch Control")));

        // Duplicate POST rejected with 409 Conflict
        mockMvc.perform(post("/api/lessons/" + lesson1Id + "/progress")
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict());

        // Lesson status updated to COMPLETED & Enrollment counter incremented
        mockMvc.perform(get("/api/lessons/" + lesson1Id)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("COMPLETED")));

        mockMvc.perform(get("/api/enrollments/" + enrollment1Id)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedLessons", is(1)));

        // Matched skills progressed while unmatched skill (Reverse Parking) stayed NOT_STARTED / score 0
        mockMvc.perform(get("/api/learners/" + learner1Id + "/skills")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.skillName=='Clutch Control')].score", hasItem(greaterThan(0))))
                .andExpect(jsonPath("$[?(@.skillName=='Clutch Control')].status", hasItem("CONFIDENT")))
                .andExpect(jsonPath("$[?(@.skillName=='Reverse Parking')].status", hasItem("NOT_STARTED")))
                .andExpect(jsonPath("$[?(@.skillName=='Reverse Parking')].score", hasItem(0)));
    }

    @Test
    void absentAttendanceDoesNotCompleteLessonAndPutAttendanceSwitchReconcilesCounters() throws Exception {
        String absentPayload = objectMapper.writeValueAsString(Map.of(
                "performanceRating", 1,
                "attendanceStatus", "ABSENT",
                "practicedTopics", List.of("Clutch Control"),
                "improvementAreas", List.of("Missed session"),
                "instructorComment", "Learner absent."
        ));

        mockMvc.perform(post("/api/lessons/" + lesson2Id + "/progress")
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(absentPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.attendanceStatus", is("ABSENT")));

        // Lesson remains SCHEDULED and enrollment completedLessons remains 0
        mockMvc.perform(get("/api/lessons/" + lesson2Id)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("SCHEDULED")));

        mockMvc.perform(get("/api/enrollments/" + enrollment1Id)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedLessons", is(0)));

        // PUT updates same row (no duplicate) to LATE -> lesson becomes COMPLETED and count becomes 1
        String latePayload = objectMapper.writeValueAsString(Map.of(
                "performanceRating", 3,
                "attendanceStatus", "LATE",
                "practicedTopics", List.of("Steering Control"),
                "improvementAreas", List.of("Arrive 5 mins early"),
                "instructorComment", "Joined 10 mins late, good steering."
        ));

        mockMvc.perform(put("/api/lessons/" + lesson2Id + "/progress")
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(latePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attendanceStatus", is("LATE")))
                .andExpect(jsonPath("$.performanceRating", is(3)));

        Assertions.assertEquals(1, lessonProgressRepository.findAll().stream()
                .filter(p -> p.getLesson().getId().equals(lesson2Id))
                .count());

        mockMvc.perform(get("/api/enrollments/" + enrollment1Id)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedLessons", is(1)));
    }

    @Test
    void manualSkillUpdateValidationAndAuthorizationRulesEnforced() throws Exception {
        Long clutchSkillId = getFirstSkillId("Clutch Control");

        // Learner blocked from updating own skill
        mockMvc.perform(patch("/api/learners/" + learner1Id + "/skills/" + clutchSkillId)
                        .header("Authorization", "Bearer " + learner1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"score\": 90, \"instructorComment\": \"Self update\"}"))
                .andExpect(status().isForbidden());

        // Unassigned instructor blocked from updating learner1 skill
        mockMvc.perform(patch("/api/learners/" + learner1Id + "/skills/" + clutchSkillId)
                        .header("Authorization", "Bearer " + otherInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"score\": 85, \"instructorComment\": \"Unauthorized\"}"))
                .andExpect(status().isForbidden());

        // Invalid score rejected
        mockMvc.perform(patch("/api/learners/" + learner1Id + "/skills/" + clutchSkillId)
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"score\": 101, \"instructorComment\": \"Too high\"}"))
                .andExpect(status().isBadRequest());

        // Valid update succeeds and maps status accurately
        mockMvc.perform(patch("/api/learners/" + learner1Id + "/skills/" + clutchSkillId)
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"score\": 65, \"instructorComment\": \"Improving nicely\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score", is(65)))
                .andExpect(jsonPath("$.status", is("IMPROVING")));

        Assertions.assertTrue(learnerSkillProgressRepository
                .findByLearnerIdAndSkillId(learner1Id, clutchSkillId).isPresent());
    }

    @Test
    void practiceTestsAndProgressSummaryAndDigitalLogbookEndToEnd() throws Exception {
        // Invalid rating rejected on lesson progress
        mockMvc.perform(post("/api/lessons/" + lesson1Id + "/progress")
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"performanceRating\": 6, \"attendanceStatus\": \"PRESENT\"}"))
                .andExpect(status().isBadRequest());

        // Unassigned instructor blocked from recording lesson progress
        mockMvc.perform(post("/api/lessons/" + lesson1Id + "/progress")
                        .header("Authorization", "Bearer " + otherInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"performanceRating\": 4, \"attendanceStatus\": \"PRESENT\"}"))
                .andExpect(status().isForbidden());

        // Record lesson progress cleanly
        mockMvc.perform(post("/api/lessons/" + lesson1Id + "/progress")
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "performanceRating", 5,
                                "attendanceStatus", "PRESENT",
                                "practicedTopics", List.of("Reverse Parking"),
                                "improvementAreas", List.of("Check rear mirrors before reversing"),
                                "instructorComment", "Nailed reverse bay parking!"
                        ))))
                .andExpect(status().isCreated());

        // Invalid practice test rejected (correct > total)
        mockMvc.perform(post("/api/learners/" + learner1Id + "/practice-tests")
                        .header("Authorization", "Bearer " + learner1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"testType\":\"ROAD_SIGNS\",\"totalQuestions\":20,\"correctAnswers\":25}"))
                .andExpect(status().isBadRequest());

        // Learner2 blocked from submitting test for Learner1
        mockMvc.perform(post("/api/learners/" + learner1Id + "/practice-tests")
                        .header("Authorization", "Bearer " + learner2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"testType\":\"ROAD_SIGNS\",\"totalQuestions\":20,\"correctAnswers\":18}"))
                .andExpect(status().isForbidden());

        // Learner1 records passing practice test (18/20 = 90%)
        MvcResult ptRes = mockMvc.perform(post("/api/learners/" + learner1Id + "/practice-tests")
                        .header("Authorization", "Bearer " + learner1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"testType\":\"ROAD_SIGNS\",\"totalQuestions\":20,\"correctAnswers\":18}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.score", is(90.0)))
                .andExpect(jsonPath("$.passed", is(true)))
                .andReturn();

        Long ptId = objectMapper.readTree(ptRes.getResponse().getContentAsString()).get("id").asLong();

        // Learner2 blocked from viewing Learner1 practice test, progress, or logbook
        mockMvc.perform(get("/api/practice-tests/" + ptId)
                        .header("Authorization", "Bearer " + learner2Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/learners/" + learner1Id + "/logbook")
                        .header("Authorization", "Bearer " + learner2Token))
                .andExpect(status().isForbidden());

        // Unassigned instructor blocked from viewing Learner1 logbook
        mockMvc.perform(get("/api/learners/" + learner1Id + "/logbook")
                        .header("Authorization", "Bearer " + otherInstructorToken))
                .andExpect(status().isForbidden());

        // Learner1 progress summary works accurately
        mockMvc.perform(get("/api/learners/" + learner1Id + "/progress")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.learnerId", is(learner1Id.intValue())))
                .andExpect(jsonPath("$.completedLessons", is(1)))
                .andExpect(jsonPath("$.averagePerformance", closeTo(5.0, 0.01)))
                .andExpect(jsonPath("$.practiceTestsAttempted", is(1)))
                .andExpect(jsonPath("$.practiceTestsPassed", is(1)))
                .andExpect(jsonPath("$.practiceTestAverageScore", closeTo(90.0, 0.01)))
                .andExpect(jsonPath("$.skillsConfidentCount", is(1)));

        // Staff and Learner1 can access full Digital Learner Logbook & feedback
        mockMvc.perform(get("/api/learners/" + learner1Id + "/logbook")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.learner.fullName", is("P5 Rahul")))
                .andExpect(jsonPath("$.lessonSummary.completedLessons", is(1)))
                .andExpect(jsonPath("$.recentLessons", hasSize(2)))
                .andExpect(jsonPath("$.practiceTests", hasSize(1)))
                .andExpect(jsonPath("$.instructorFeedback", hasSize(1)))
                .andExpect(jsonPath("$.timeline", hasSize(greaterThan(1))));

        mockMvc.perform(get("/api/learners/" + learner1Id + "/feedback")
                        .header("Authorization", "Bearer " + assignedInstructorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].instructorComment", is("Nailed reverse bay parking!")));
    }

    private Long getFirstSkillId(String skillName) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/skills")
                        .param("vehicleType", "CAR")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode array = objectMapper.readTree(result.getResponse().getContentAsString());
        for (JsonNode node : array) {
            if (skillName.equals(node.get("name").asText())) {
                return node.get("id").asLong();
            }
        }
        throw new IllegalStateException("Skill not found: " + skillName);
    }

    private User createTestUser(String fullName, String email, Role role) {
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone("9800000" + Math.abs(email.hashCode() % 1000));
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

    private Long createInstructor(Long userId, String code, String name, String phone, List<String> skills)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/api/instructors")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "employeeCode", code,
                                "fullName", name,
                                "phone", phone,
                                "experienceYears", 5,
                                "preferredShift", "MORNING",
                                "skills", skills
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

    private Long createVehicle(String number, String model, String type) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/vehicles")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleNumber", number,
                                "model", model,
                                "vehicleType", type,
                                "fuelType", "PETROL"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long createLearner(Long userId, String name, String email, String phone, String pref) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "fullName", name,
                                "email", email,
                                "phone", phone,
                                "vehiclePreference", pref,
                                "pickupLocation", "MG Road"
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

    private void createEnrollmentCheckOnly(Long enrollmentId) {
        Assertions.assertNotNull(enrollmentId);
    }

    private Long createLesson(
            Long learnerId,
            Long enrollmentId,
            Long instructorId,
            Long vehicleId,
            LocalDate date,
            String startTime
    ) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "enrollmentId", enrollmentId,
                                "instructorId", instructorId,
                                "vehicleId", vehicleId,
                                "lessonDate", date.toString(),
                                "startTime", startTime,
                                "pickupRequired", false
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }
}
