package com.drivingschool;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Course;
import com.drivingschool.entity.EnquiryStatus;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.EnquiryRepository;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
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
class Phase2IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LearnerRepository learnerRepository;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String ownerToken;
    private String staffToken;
    private String instructorToken;
    private String learnerToken;
    private Long learnerUserId;

    @BeforeEach
    void setUp() throws Exception {
        createTestUser("Phase2 Owner", "p2.owner@driveeaze.test", Role.OWNER);
        createTestUser("Phase2 Staff", "p2.staff@driveeaze.test", Role.STAFF);
        createTestUser("Phase2 Instructor", "p2.inst@driveeaze.test", Role.INSTRUCTOR);
        User learnerUser = createTestUser("Phase2 Learner", "p2.learner@driveeaze.test", Role.LEARNER);
        learnerUserId = learnerUser.getId();

        ownerToken = login("p2.owner@driveeaze.test");
        staffToken = login("p2.staff@driveeaze.test");
        instructorToken = login("p2.inst@driveeaze.test");
        learnerToken = login("p2.learner@driveeaze.test");
    }

    @Test
    void seededCoursesExistAndCourseCrudEnforcesRoles() throws Exception {
        mockMvc.perform(get("/api/courses/active").header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", greaterThanOrEqualTo(4)))
                .andExpect(jsonPath("$[*].name", hasItem("Two-Wheeler")))
                .andExpect(jsonPath("$[*].name", hasItem("Car Learner")))
                .andExpect(jsonPath("$[*].name", hasItem("Car + Licence")))
                .andExpect(jsonPath("$[*].name", hasItem("Refresher")));

        // STAFF cannot create a course (403)
        mockMvc.perform(post("/api/courses")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Staff Blocked Course",
                                "vehicleType", "CAR",
                                "price", 5000,
                                "totalLessons", 10,
                                "lessonDurationMinutes", 45
                        ))))
                .andExpect(status().isForbidden());

        // OWNER creates, updates, and deactivates a course
        MvcResult createRes = mockMvc.perform(post("/api/courses")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Highway Intensive",
                                "description", "Weekend highway sessions",
                                "vehicleType", "CAR",
                                "price", 4200,
                                "totalLessons", 6,
                                "lessonDurationMinutes", 60,
                                "theoryClasses", 1,
                                "simulatorSessions", 0,
                                "licenceServiceIncluded", false
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.active", is(true)))
                .andReturn();

        Long courseId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/courses/" + courseId + "/status")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active", is(false)));
    }

    @Test
    void enquiryCrudLifecycleDuplicateAndValidationWork() throws Exception {
        // Invalid enquiry fails validation (missing phone & courseInterested)
        mockMvc.perform(post("/api/enquiries")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Invalid Only\"}"))
                .andExpect(status().isBadRequest());

        // Learner and Instructor cannot access enquiries (403)
        mockMvc.perform(get("/api/enquiries").header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/enquiries").header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        MvcResult created = mockMvc.perform(post("/api/enquiries")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Rohan Kulkarni",
                                "email", "rohan.k@example.com",
                                "phone", "9811112222",
                                "courseInterested", "Car Learner",
                                "vehicleType", "CAR",
                                "source", "WHATSAPP",
                                "pickupRequired", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("NEW")))
                .andReturn();

        Long enquiryId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate open enquiry with same phone + course rejected (409)
        mockMvc.perform(post("/api/enquiries")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Rohan Kulkarni",
                                "phone", "9811112222",
                                "courseInterested", "Car Learner"
                        ))))
                .andExpect(status().isConflict());

        // Update enquiry
        mockMvc.perform(put("/api/enquiries/" + enquiryId)
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Rohan Kulkarni",
                                "email", "rohan.k@example.com",
                                "phone", "9811112222",
                                "courseInterested", "Car Learner",
                                "notes", "Prefers morning slot"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notes", is("Prefers morning slot")));

        // Status transitions
        mockMvc.perform(patch("/api/enquiries/" + enquiryId + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CONTACTED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CONTACTED")));

        mockMvc.perform(patch("/api/enquiries/" + enquiryId + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"TRIAL_SCHEDULED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("TRIAL_SCHEDULED")));

        // Delete enquiry works before enrollment
        mockMvc.perform(delete("/api/enquiries/" + enquiryId).header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void learnerCrudSearchDuplicatesAndOwnProfileAccessWork() throws Exception {
        MvcResult l1Res = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", learnerUserId,
                                "fullName", "Phase2 Learner",
                                "email", "p2.learner@driveeaze.test",
                                "phone", "9822223333",
                                "vehiclePreference", "CAR"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId", is(learnerUserId.intValue())))
                .andReturn();
        Long learnerId = objectMapper.readTree(l1Res.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate email rejected (409)
        mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Another Person",
                                "email", "p2.learner@driveeaze.test",
                                "phone", "9899990000"
                        ))))
                .andExpect(status().isConflict());

        // Family member sharing phone number with different name & distinct email succeeds
        MvcResult l2Res = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Sibling Learner",
                                "email", "sibling@driveeaze.test",
                                "phone", "9822223333"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long otherLearnerId = objectMapper.readTree(l2Res.getResponse().getContentAsString()).get("id").asLong();

        // Search by phone
        mockMvc.perform(get("/api/learners?search=9822223333")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", is(2)));

        // Learner can access own profile, blocked from viewing other learner (403)
        mockMvc.perform(get("/api/learners/me").header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(learnerId.intValue())));

        mockMvc.perform(get("/api/learners/" + otherLearnerId).header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void enrollmentRulesAndValidationEnforced() throws Exception {
        Course carCourse = courseRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(c -> c.getName().equals("Car Learner"))
                .findFirst()
                .orElseThrow();

        // Create active learner & inactive learner
        Long activeLearnerId = createLearnerViaApi("Active Enrollee", "active.enrollee@driveeaze.test", "9833334444");
        Long inactiveLearnerId = createLearnerViaApi("Inactive Enrollee", "inactive.enrollee@driveeaze.test", "9844445555");
        mockMvc.perform(patch("/api/learners/" + inactiveLearnerId + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk());

        // Create inactive course
        MvcResult inactiveCourseRes = mockMvc.perform(post("/api/courses")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Archived Course",
                                "vehicleType", "CAR",
                                "price", 3000,
                                "totalLessons", 5,
                                "lessonDurationMinutes", 45
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long inactiveCourseId = objectMapper.readTree(inactiveCourseRes.getResponse().getContentAsString()).get("id").asLong();
        mockMvc.perform(patch("/api/courses/" + inactiveCourseId + "/status")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk());

        // Invalid learner (404) & invalid course (404)
        mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("learnerId", 999999L, "courseId", carCourse.getId()))))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("learnerId", activeLearnerId, "courseId", 999999L))))
                .andExpect(status().isNotFound());

        // Inactive learner (400) & inactive course (400)
        mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("learnerId", inactiveLearnerId, "courseId", carCourse.getId()))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("learnerId", activeLearnerId, "courseId", inactiveCourseId))))
                .andExpect(status().isBadRequest());

        // Valid enrollment initializes lesson counts and default course price
        MvcResult enrRes = mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", activeLearnerId,
                                "courseId", carCourse.getId()
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalLessons", is(20)))
                .andExpect(jsonPath("$.completedLessons", is(0)))
                .andExpect(jsonPath("$.remainingLessons", is(20)))
                .andExpect(jsonPath("$.agreedFee", is(7500.0)))
                .andExpect(jsonPath("$.status", is("ACTIVE")))
                .andReturn();
        Long enrollmentId = objectMapper.readTree(enrRes.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate active enrollment rejected (409)
        mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", activeLearnerId,
                                "courseId", carCourse.getId()
                        ))))
                .andExpect(status().isConflict());

        // FROZEN not enabled in Phase 2 (400)
        mockMvc.perform(put("/api/enrollments/" + enrollmentId)
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"FROZEN\"}"))
                .andExpect(status().isBadRequest());

        // Cancel enrollment succeeds
        mockMvc.perform(patch("/api/enrollments/" + enrollmentId + "/cancel")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CANCELLED")));
    }

    @Test
    void enquiryConversionIsTransactionalAndPreventsDuplicateLearners() throws Exception {
        Course twoWheeler = courseRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(c -> c.getName().equals("Two-Wheeler"))
                .findFirst()
                .orElseThrow();

        Course carPlusLicence = courseRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(c -> c.getName().equals("Car + Licence"))
                .findFirst()
                .orElseThrow();

        long learnerCountBefore = learnerRepository.count();

        // Create enquiry 1
        MvcResult enq1 = mockMvc.perform(post("/api/enquiries")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Meera Joshi",
                                "email", "meera.joshi@example.com",
                                "phone", "9855556666",
                                "courseInterested", "Two-Wheeler",
                                "vehicleType", "TWO_WHEELER"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long enq1Id = objectMapper.readTree(enq1.getResponse().getContentAsString()).get("id").asLong();

        // Failing conversion (nonexistent course) must NOT create a partial learner or change enquiry status
        mockMvc.perform(post("/api/enquiries/" + enq1Id + "/convert")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("courseId", 999999L))))
                .andExpect(status().isNotFound());

        assertEquals(learnerCountBefore, learnerRepository.count());
        assertEquals(EnquiryStatus.NEW, enquiryRepository.findById(enq1Id).orElseThrow().getStatus());

        // Successful conversion creates learner, enrollment, and marks enquiry ENROLLED
        MvcResult convertRes = mockMvc.perform(post("/api/enquiries/" + enq1Id + "/convert")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "courseId", twoWheeler.getId(),
                                "pickupLocation", "Kothrud Depot"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.enquiry.status", is("ENROLLED")))
                .andExpect(jsonPath("$.learner.id", notNullValue()))
                .andExpect(jsonPath("$.enrollment.totalLessons", is(10)))
                .andExpect(jsonPath("$.enrollment.remainingLessons", is(10)))
                .andExpect(jsonPath("$.enrollment.agreedFee", is(3500.0)))
                .andReturn();

        Long createdLearnerId = objectMapper.readTree(convertRes.getResponse().getContentAsString())
                .get("learner").get("id").asLong();
        assertEquals(learnerCountBefore + 1, learnerRepository.count());

        // Create second enquiry for same person on another course -> converts without duplicating Learner
        MvcResult enq2 = mockMvc.perform(post("/api/enquiries")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Meera Joshi",
                                "email", "meera.joshi@example.com",
                                "phone", "9855556666",
                                "courseInterested", "Car + Licence"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long enq2Id = objectMapper.readTree(enq2.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/enquiries/" + enq2Id + "/convert")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "courseId", carPlusLicence.getId()
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.learner.id", is(createdLearnerId.intValue())))
                .andExpect(jsonPath("$.enquiry.status", is("ENROLLED")))
                .andExpect(jsonPath("$.enrollment.agreedFee", is(10500.0)));

        assertEquals(learnerCountBefore + 1, learnerRepository.count());
    }

    private Long createLearnerViaApi(String fullName, String email, String phone) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", fullName,
                                "email", email,
                                "phone", phone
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
