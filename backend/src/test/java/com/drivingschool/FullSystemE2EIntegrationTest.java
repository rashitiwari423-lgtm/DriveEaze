package com.drivingschool;

import static org.hamcrest.Matchers.closeTo;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.dto.OwnerDashboardResponse;
import com.drivingschool.entity.Course;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.service.DashboardService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

/**
 * Full Phase 12 end-to-end integration test exercising Phases 1-11 in a single connected lifecycle.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class FullSystemE2EIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private DashboardService dashboardService;
    @Autowired private PasswordEncoder passwordEncoder;

    @Test
    void completeDrivingSchoolWorkflowEndToEnd() throws Exception {
        OwnerDashboardResponse baseline = dashboardService.getOwnerDashboard();
        // 1. Auth setup & /api/auth/me check across all 4 roles
        createUser("E2E Owner", "e2e.owner@driveeaze.test", Role.OWNER, "9200000001");
        createUser("E2E Staff", "e2e.staff@driveeaze.test", Role.STAFF, "9200000002");
        User instUser = createUser("E2E Inst", "e2e.inst@driveeaze.test", Role.INSTRUCTOR, "9200000003");
        User learnerUser = createUser("E2E Kabir", "e2e.kabir@driveeaze.test", Role.LEARNER, "9200000004");

        String ownerToken = login("e2e.owner@driveeaze.test");
        String staffToken = login("e2e.staff@driveeaze.test");
        String instToken = login("e2e.inst@driveeaze.test");
        String learnerToken = login("e2e.kabir@driveeaze.test");

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role", is("LEARNER")))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // 2. Enquiry -> Update -> Convert -> Learner -> Enrollment
        MvcResult enqRes = mockMvc.perform(post("/api/enquiries")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "E2E Kabir",
                                "email", "e2e.kabir@driveeaze.test",
                                "phone", "9200000004",
                                "courseInterested", "Car Learner",
                                "vehicleType", "CAR",
                                "source", "WALK_IN"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long enquiryId = jsonId(enqRes);

        mockMvc.perform(patch("/api/enquiries/" + enquiryId + "/status")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CONTACTED\",\"notes\":\"Called learner\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CONTACTED")));

        Course carCourse = courseRepository.findAll().stream()
                .filter(c -> "CAR".equalsIgnoreCase(c.getVehicleType()) && c.getPrice().doubleValue() == 7500.0)
                .findFirst().orElseThrow();

        MvcResult convRes = mockMvc.perform(post("/api/enquiries/" + enquiryId + "/convert")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", learnerUser.getId(),
                                "courseId", carCourse.getId(),
                                "agreedFee", 7500.0,
                                "startDate", LocalDate.now().toString()
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode convJson = objectMapper.readTree(convRes.getResponse().getContentAsString());
        Long learnerId = convJson.get("learner").get("id").asLong();
        Long enrollmentId = convJson.get("enrollment").get("id").asLong();

        // 3. Payments: 4000 + 2000 = 6000 paid, 1500 remaining
        MvcResult pay1 = mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "enrollmentId", enrollmentId,
                                "amount", 4000,
                                "paymentMethod", "UPI",
                                "paymentType", "COURSE_FEE",
                                "transactionReference", "UPI-E2E-1"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long pay1Id = jsonId(pay1);

        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "enrollmentId", enrollmentId,
                                "amount", 2000,
                                "paymentMethod", "CASH",
                                "paymentType", "COURSE_FEE"
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/enrollments/" + enrollmentId + "/payment-summary")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paidAmount", closeTo(6000.0, 0.01)))
                .andExpect(jsonPath("$.remainingAmount", closeTo(1500.0, 0.01)));

        mockMvc.perform(get("/api/payments/" + pay1Id + "/receipt")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.remainingAmount", closeTo(1500.0, 0.01)));

        // 4. Scheduling overlap & adjacent + Breakdown & Replacement
        Long instId = createInstructor(ownerToken, instUser.getId());
        for (DayOfWeek dow : DayOfWeek.values()) {
            mockMvc.perform(post("/api/instructors/" + instId + "/availability")
                            .header("Authorization", "Bearer " + ownerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "dayOfWeek", dow.name(), "startTime", "06:00", "endTime", "20:00"))))
                    .andExpect(status().isCreated());
        }

        Long car1Id = createVehicle(ownerToken, "MH12E2E01", "Swift Dual");
        Long car2Id = createVehicle(ownerToken, "MH12E2E02", "i20 Dual");
        LocalDate lessonDate = LocalDate.now().plusDays(1);

        // Book 10:00-10:45
        Long lesson1Id = createLesson(staffToken, learnerId, enrollmentId, instId, car1Id, lessonDate, "10:00");

        // Overlap 10:30-11:15 -> 409 Conflict
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId, "enrollmentId", enrollmentId,
                                "instructorId", instId, "vehicleId", car1Id,
                                "lessonDate", lessonDate.toString(), "startTime", "10:30", "pickupRequired", false))))
                .andExpect(status().isConflict());

        // Adjacent 10:45-11:30 -> 201 Created
        createLesson(staffToken, learnerId, enrollmentId, instId, car1Id, lessonDate, "10:45");

        // Breakdown car1 -> find car2 -> replace car1 with car2 on lesson1
        mockMvc.perform(post("/api/vehicles/" + car1Id + "/breakdown")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Clutch failure\",\"severity\":\"HIGH\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/lessons/" + lesson1Id + "/replacement-vehicles")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].vehicleId", hasItem(car2Id.intValue())));

        mockMvc.perform(post("/api/lessons/" + lesson1Id + "/replace-vehicle")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "replacementVehicleId", car2Id, "reason", "Primary car breakdown"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lesson.vehicleId", is(car2Id.intValue())));

        // 5. Lesson Progress -> Skills -> Practice Test -> Logbook
        mockMvc.perform(post("/api/lessons/" + lesson1Id + "/progress")
                        .header("Authorization", "Bearer " + instToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "performanceRating", 5,
                                "attendanceStatus", "PRESENT",
                                "practicedTopics", List.of("Clutch Control"),
                                "instructorComment", "Great clutch control"))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/learners/" + learnerId + "/practice-tests")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"testType\":\"ROAD_SIGNS\",\"totalQuestions\":20,\"correctAnswers\":18}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.passed", is(true)));

        // 6. Licence + RTO Test Attempt 1 FAILED -> Attempt 2 PASSED + Logbook check
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "licenceNumber", "MH12E2ELIC01",
                                "issueDate", LocalDate.now().minusDays(45).toString(),
                                "expiryDate", LocalDate.now().plusDays(120).toString(),
                                "licenceType", "LEARNER_CAR"))))
                .andExpect(status().isCreated());

        Long rto1Id = createRtoTest(staffToken, learnerId, LocalDate.now().plusDays(3));
        completeAndResultRtoTest(staffToken, rto1Id, LocalDate.now().plusDays(3), "FAILED");

        Long rto2Id = createRtoTest(staffToken, learnerId, LocalDate.now().plusDays(10));
        completeAndResultRtoTest(staffToken, rto2Id, LocalDate.now().plusDays(10), "PASSED");

        mockMvc.perform(get("/api/learners/" + learnerId + "/logbook")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lessonSummary.completedLessons", is(1)))
                .andExpect(jsonPath("$.licence.licenceNumber", is("MH12E2ELIC01")))
                .andExpect(jsonPath("$.rtoTests.length()", is(2)));

        // 7. Course Freeze -> Booking blocked -> Resume -> Booking allowed
        MvcResult frzRes = mockMvc.perform(post("/api/enrollments/" + enrollmentId + "/freeze")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Travel\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        Long freezeId = jsonId(frzRes);

        mockMvc.perform(patch("/api/freezes/" + freezeId + "/approve")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enrollmentStatus", is("FROZEN")));

        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId, "enrollmentId", enrollmentId,
                                "instructorId", instId, "vehicleId", car2Id,
                                "lessonDate", lessonDate.toString(), "startTime", "12:00", "pickupRequired", false))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Course is currently frozen.")));

        mockMvc.perform(patch("/api/freezes/" + freezeId + "/resume")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enrollmentStatus", is("ACTIVE")));

        // 8. Progress Sharing -> Public check -> Revoke -> Regenerate
        MvcResult shareRes = mockMvc.perform(post("/api/learners/" + learnerId + "/progress-share")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isCreated())
                .andReturn();
        Long shareId = jsonId(shareRes);
        String token1 = objectMapper.readTree(shareRes.getResponse().getContentAsString()).get("token").asText();

        String publicJson = mockMvc.perform(get("/api/shared/progress/" + token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedLessons", is(1)))
                .andReturn().getResponse().getContentAsString();
        Assertions.assertFalse(publicJson.contains("9200000004"));
        Assertions.assertFalse(publicJson.contains("MH12E2ELIC01"));
        Assertions.assertFalse(publicJson.contains("UPI-E2E-1"));

        mockMvc.perform(patch("/api/progress-share/" + shareId + "/revoke")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/shared/progress/" + token1))
                .andExpect(status().isGone());

        // 9. Fraud Scan + Owner Dashboard + Reports + Chatbot + Error Handling
        mockMvc.perform(post("/api/fraud-alerts/scan")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/expenses")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category\":\"FUEL\",\"amount\":1500,\"description\":\"Fuel\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/dashboard/owner")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalLearners", is((int) (baseline.totalLearners() + 1))))
                .andExpect(jsonPath("$.completedLessons", is((int) (baseline.completedLessons() + 1))))
                .andExpect(jsonPath("$.monthlyRevenue", closeTo(baseline.monthlyRevenue().doubleValue() + 6000.0, 0.01)))
                .andExpect(jsonPath("$.monthlyExpenses", closeTo(baseline.monthlyExpenses().doubleValue() + 1500.0, 0.01)))
                .andExpect(jsonPath("$.pendingPayments", closeTo(baseline.pendingPayments().doubleValue() + 1500.0, 0.01)))
                .andExpect(jsonPath("$.vehicleAlerts", greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/reports/rto/pass-rate")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstAttemptTotal", is(1)))
                .andExpect(jsonPath("$.firstAttemptPassed", is(0)));

        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How much did we earn this month?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("6,000")));

        // Common error checks (404 / 403 / 401)
        mockMvc.perform(get("/api/learners/999999").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/dashboard/owner").header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/dashboard/owner"))
                .andExpect(status().isUnauthorized());
    }

    private User createUser(String name, String email, Role role, String phone) {
        User u = new User();
        u.setFullName(name);
        u.setEmail(email);
        u.setPhone(phone);
        u.setPasswordHash(passwordEncoder.encode("Password@123"));
        u.setRole(role);
        u.setActive(true);
        return userRepository.save(u);
    }

    private String login(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "Password@123"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    private Long createInstructor(String token, Long userId) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/instructors")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId, "employeeCode", "E2E-I1", "fullName", "E2E Inst",
                                "phone", "9200000003", "experienceYears", 5,
                                "preferredShift", "FULL_DAY", "skills", List.of("CAR")))))
                .andExpect(status().isCreated())
                .andReturn();
        return jsonId(res);
    }

    private Long createVehicle(String token, String num, String model) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/vehicles")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleNumber", num, "model", model,
                                "vehicleType", "CAR", "fuelType", "PETROL"))))
                .andExpect(status().isCreated())
                .andReturn();
        return jsonId(res);
    }

    private Long createLesson(
            String token, Long learnerId, Long enrollmentId, Long instId, Long carId, LocalDate date, String start
    ) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId, "enrollmentId", enrollmentId,
                                "instructorId", instId, "vehicleId", carId,
                                "lessonDate", date.toString(), "startTime", start, "pickupRequired", false))))
                .andExpect(status().isCreated())
                .andReturn();
        return jsonId(res);
    }

    private Long createRtoTest(String token, Long learnerId, LocalDate date) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/rto-tests")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId, "testDate", date.toString(),
                                "testType", "CAR_DRIVING_TEST", "testCenter", "Pune RTO"))))
                .andExpect(status().isCreated())
                .andReturn();
        return jsonId(res);
    }

    private void completeAndResultRtoTest(String token, Long testId, LocalDate date, String result) throws Exception {
        mockMvc.perform(put("/api/rto-tests/" + testId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "testDate", date.toString(), "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune RTO", "status", "COMPLETED"))))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/rto-tests/" + testId + "/result")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"" + result + "\"}"))
                .andExpect(status().isOk());
    }

    private Long jsonId(MvcResult res) throws Exception {
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }
}
