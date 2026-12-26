package com.drivingschool;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Course;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.EnquiryRepository;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Non-transactional Member 4 Phase 2 QA integration tests executing real committed MySQL writes.
 *
 * <p>Unlike {@code @Transactional} tests that roll back before flush, this suite catches real
 * database constraint issues (such as {@code uk_enquiries_converted_learner} and
 * {@code uk_enrollments_active_learner_course}).
 */
@SpringBootTest
@AutoConfigureMockMvc
class Phase2QaIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private LearnerRepository learnerRepository;
    @Autowired private EnquiryRepository enquiryRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private final List<Long> createdEnrollmentIds = new ArrayList<>();
    private final List<Long> createdEnquiryIds = new ArrayList<>();
    private final List<Long> createdLearnerIds = new ArrayList<>();
    private final List<Long> createdCourseIds = new ArrayList<>();
    private final List<Long> createdUserIds = new ArrayList<>();

    @AfterEach
    void cleanupCommittedRows() {
        for (Long id : createdEnrollmentIds) {
            enrollmentRepository.deleteById(id);
        }
        for (Long id : createdEnquiryIds) {
            enquiryRepository.deleteById(id);
        }
        for (Long id : createdLearnerIds) {
            learnerRepository.deleteById(id);
        }
        for (Long id : createdCourseIds) {
            courseRepository.deleteById(id);
        }
        for (Long id : createdUserIds) {
            userRepository.deleteById(id);
        }
        createdEnrollmentIds.clear();
        createdEnquiryIds.clear();
        createdLearnerIds.clear();
        createdCourseIds.clear();
        createdUserIds.clear();
    }

    @Test
    void healthAndCorsHeadersWorkForFrontendOrigin() throws Exception {
        mockMvc.perform(get("/api/health").header("Origin", "http://localhost:5173"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
                .andExpect(jsonPath("$.status", is("UP")))
                .andExpect(jsonPath("$.service", is("DriveEaze Backend")));

        mockMvc.perform(options("/api/enquiries")
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "Authorization,Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));

        mockMvc.perform(options("/api/enquiries")
                        .header("Origin", "https://untrusted.example.com")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden());
    }

    @Test
    void committedEndToEndEnquiryToMultipleEnrollmentsAndReEnrollmentWorks() throws Exception {
        String suffix = String.valueOf(System.nanoTime() % 1_000_000L);
        String phone = "9876" + String.format("%06d", Long.parseLong(suffix));
        String email = "qa.phase2." + suffix + "@driveeaze.test";

        User owner = createUser("QA Owner " + suffix, "qa.owner." + suffix + "@driveeaze.test", Role.OWNER);
        User staff = createUser("QA Staff " + suffix, "qa.staff." + suffix + "@driveeaze.test", Role.STAFF);
        String ownerToken = login(owner.getEmail());
        String staffToken = login(staff.getEmail());

        Course twoWheeler = courseRepository.findAllByOrderByIdAsc().stream()
                .filter(c -> "Two-Wheeler".equals(c.getName()))
                .findFirst()
                .orElseThrow();
        Course carLearner = courseRepository.findAllByOrderByIdAsc().stream()
                .filter(c -> "Car Learner".equals(c.getName()))
                .findFirst()
                .orElseThrow();

        // 1. Create first enquiry and commit
        Long enquiry1Id = createEnquiry(staffToken, "QA Learner " + suffix, email, phone, "Two-Wheeler");

        // 2. Duplicate open enquiry rejected with 409
        mockMvc.perform(post("/api/enquiries")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "QA Learner " + suffix,
                                "phone", phone,
                                "courseInterested", "Two-Wheeler",
                                "source", "CALL"
                        ))))
                .andExpect(status().isConflict());

        // 3. Progress enquiry status
        mockMvc.perform(patch("/api/enquiries/" + enquiry1Id + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CONTACTED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CONTACTED")));

        // 4. Convert first enquiry -> creates committed learner + enrollment
        MvcResult conv1 = mockMvc.perform(post("/api/enquiries/" + enquiry1Id + "/convert")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "courseId", twoWheeler.getId(),
                                "pickupLocation", "Kothrud",
                                "startDate", LocalDate.now().toString()
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.enquiry.status", is("ENROLLED")))
                .andReturn();
        JsonNode conv1Json = objectMapper.readTree(conv1.getResponse().getContentAsString());
        Long learnerId = conv1Json.get("learner").get("id").asLong();
        Long enrollment1Id = conv1Json.get("enrollment").get("id").asLong();
        createdLearnerIds.add(learnerId);
        createdEnrollmentIds.add(enrollment1Id);

        // 5. Create SECOND enquiry for SAME learner on a DIFFERENT course & convert (committed MySQL!)
        // This failed with 409 DataIntegrityViolationException prior to V202612270400.
        Long enquiry2Id = createEnquiry(staffToken, "QA Learner " + suffix, email, phone, "Car Learner");
        MvcResult conv2 = mockMvc.perform(post("/api/enquiries/" + enquiry2Id + "/convert")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "courseId", carLearner.getId(),
                                "pickupLocation", "Kothrud",
                                "startDate", LocalDate.now().toString()
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.enquiry.status", is("ENROLLED")))
                .andExpect(jsonPath("$.learner.id", is(learnerId.intValue())))
                .andReturn();
        Long enrollment2Id = objectMapper.readTree(conv2.getResponse().getContentAsString())
                .get("enrollment").get("id").asLong();
        createdEnrollmentIds.add(enrollment2Id);

        // Verify learner search returns the single learner and both enrollments persist
        mockMvc.perform(get("/api/learners?search=" + phone)
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", is(1)));

        mockMvc.perform(get("/api/learners/" + learnerId + "/enrollments")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", is(2)));

        // 6. Duplicate ACTIVE enrollment on Car Learner rejected (409)
        mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "courseId", carLearner.getId()
                        ))))
                .andExpect(status().isConflict());

        // 7. Invalid date range rejected (400)
        mockMvc.perform(put("/api/enrollments/" + enrollment2Id)
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "startDate", "2027-01-10",
                                "expectedEndDate", "2027-01-01"
                        ))))
                .andExpect(status().isBadRequest());

        // 8. Cancel enrollment and confirm re-enrollment succeeds (verifies active_key generated column!)
        mockMvc.perform(patch("/api/enrollments/" + enrollment2Id + "/cancel")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CANCELLED")));

        MvcResult reEnrollRes = mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "courseId", carLearner.getId(),
                                "startDate", LocalDate.now().plusDays(1).toString()
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("ACTIVE")))
                .andReturn();
        createdEnrollmentIds.add(jsonId(reEnrollRes));

        // 9. Owner creates & deactivates course; inactive course rejects enrollment (400)
        MvcResult courseRes = mockMvc.perform(post("/api/courses")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "QA Temp Course " + suffix,
                                "description", "Automated QA test course",
                                "vehicleType", "CAR",
                                "price", 2500,
                                "totalLessons", 5,
                                "lessonDurationMinutes", 45,
                                "theoryClasses", 1,
                                "simulatorSessions", 0,
                                "licenceServiceIncluded", false
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long tempCourseId = jsonId(courseRes);
        createdCourseIds.add(tempCourseId);

        mockMvc.perform(patch("/api/courses/" + tempCourseId + "/status")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/courses/active").header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("Car Learner")));

        mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "courseId", tempCourseId
                        ))))
                .andExpect(status().isBadRequest());

        // Verify exact committed row count for this learner's enrollments
        assertEquals(3, enrollmentRepository.findByLearnerIdOrderByCreatedAtDesc(learnerId).size());
    }

    private Long createEnquiry(String token, String name, String email, String phone, String course) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/enquiries")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", name,
                                "email", email,
                                "phone", phone,
                                "courseInterested", course,
                                "source", "WHATSAPP",
                                "pickupRequired", true
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long id = jsonId(res);
        createdEnquiryIds.add(id);
        return id;
    }

    private User createUser(String fullName, String email, Role role) {
        User u = new User();
        u.setFullName(fullName);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("QaPass123!"));
        u.setRole(role);
        u.setActive(true);
        User saved = userRepository.save(u);
        createdUserIds.add(saved.getId());
        return saved;
    }

    private String login(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "QaPass123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    private Long jsonId(MvcResult res) throws Exception {
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }
}
