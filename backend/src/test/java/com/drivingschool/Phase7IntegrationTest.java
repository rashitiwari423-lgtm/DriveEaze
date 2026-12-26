package com.drivingschool;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Course;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.UserRepository;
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
class Phase7IntegrationTest {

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

    private String ownerToken;
    private String staffToken;
    private String instructorToken;
    private String learner1Token;
    private String learner2Token;

    private Long learner1Id;
    private Long enrollment1Id;
    private Long instId;
    private Long carId;
    private LocalDate nextMonday;

    @BeforeEach
    void setUp() throws Exception {
        createTestUser("P7 Owner", "p7.owner@driveeaze.test", Role.OWNER);
        createTestUser("P7 Staff", "p7.staff@driveeaze.test", Role.STAFF);
        User instUser = createTestUser("P7 Inst", "p7.inst@driveeaze.test", Role.INSTRUCTOR);
        User l1User = createTestUser("P7 Riya", "p7.riya@driveeaze.test", Role.LEARNER);
        createTestUser("P7 Karan", "p7.karan@driveeaze.test", Role.LEARNER);

        ownerToken = login("p7.owner@driveeaze.test");
        staffToken = login("p7.staff@driveeaze.test");
        instructorToken = login("p7.inst@driveeaze.test");
        learner1Token = login("p7.riya@driveeaze.test");
        learner2Token = login("p7.karan@driveeaze.test");

        instId = createInstructor(instUser.getId(), "P7-I1", "P7 Inst", "9700001001");
        nextMonday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY));
        createAvailability(instId, "MONDAY", "06:00", "20:00");
        carId = createVehicle("MH77P7001", "Maruti Swift Dual", "CAR");

        learner1Id = createLearner(l1User.getId(), "P7 Riya", "p7.riya@driveeaze.test", "9711001001");
        Course carCourse = courseRepository.findAll().stream()
                .filter(c -> "CAR".equalsIgnoreCase(c.getVehicleType()) && c.getPrice().doubleValue() == 7500.0)
                .findFirst()
                .orElseThrow();
        enrollment1Id = createEnrollment(learner1Id, carCourse.getId(), 7500.0);
    }

    @Test
    void paymentHistorySummaryReceiptValidationAndAuthorizationWork() throws Exception {
        // Add first partial payment (4000 via UPI)
        MvcResult p1Res = mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "enrollmentId", enrollment1Id,
                                "amount", 4000,
                                "paymentMethod", "UPI",
                                "paymentType", "COURSE_FEE",
                                "transactionReference", "UPI-P7-001"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amount", is(4000.0)))
                .andExpect(jsonPath("$.paymentMethod", is("UPI")))
                .andReturn();

        Long payment1Id = objectMapper.readTree(p1Res.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate UPI transaction reference -> 409 Conflict
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "enrollmentId", enrollment1Id,
                                "amount", 1000,
                                "paymentMethod", "UPI",
                                "paymentType", "COURSE_FEE",
                                "transactionReference", "UPI-P7-001"
                        ))))
                .andExpect(status().isConflict());

        // Overpayment (4000 > remaining 3500) -> 400 Bad Request
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "enrollmentId", enrollment1Id,
                                "amount", 4000,
                                "paymentMethod", "CASH",
                                "paymentType", "COURSE_FEE"
                        ))))
                .andExpect(status().isBadRequest());

        // Remaining balance summary = 7500 total, 4000 paid, 3500 remaining
        mockMvc.perform(get("/api/enrollments/" + enrollment1Id + "/payment-summary")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalFee", is(7500.0)))
                .andExpect(jsonPath("$.paidAmount", is(4000.0)))
                .andExpect(jsonPath("$.remainingAmount", is(3500.0)));

        // Receipt & history accessible by owning learner
        mockMvc.perform(get("/api/payments/" + payment1Id + "/receipt")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.learnerName", is("P7 Riya")))
                .andExpect(jsonPath("$.totalPaid", is(4000.0)))
                .andExpect(jsonPath("$.remainingAmount", is(3500.0)));

        mockMvc.perform(get("/api/learners/" + learner1Id + "/payments")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // Other learner & Instructor blocked (403)
        mockMvc.perform(get("/api/learners/" + learner1Id + "/payments")
                        .header("Authorization", "Bearer " + learner2Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/payments")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/payments/" + payment1Id)
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void courseFreezeLifecycleSchedulingBlockAndResumeWork() throws Exception {
        // Schedule and record progress for lesson 1 BEFORE freeze so we verify history stays intact
        Long lesson1Id = createLesson(learner1Id, enrollment1Id, instId, carId, nextMonday, "07:00");
        mockMvc.perform(post("/api/lessons/" + lesson1Id + "/progress")
                        .header("Authorization", "Bearer " + instructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "performanceRating", 4,
                                "attendanceStatus", "PRESENT",
                                "practicedTopics", List.of("Steering Control"),
                                "instructorComment", "Good start"
                        ))))
                .andExpect(status().isCreated());

        // Learner requests freeze
        MvcResult f1Res = mockMvc.perform(post("/api/enrollments/" + enrollment1Id + "/freeze")
                        .header("Authorization", "Bearer " + learner1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Medical leave\",\"startDate\":\"" + LocalDate.now() + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("REQUESTED")))
                .andReturn();
        Long freeze1Id = objectMapper.readTree(f1Res.getResponse().getContentAsString()).get("id").asLong();

        // Learner & Instructor cannot approve freeze -> 403
        mockMvc.perform(patch("/api/freezes/" + freeze1Id + "/approve")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/freezes/" + freeze1Id + "/approve")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        // Reject freeze -> REJECTED, cannot approve or resume rejected freeze
        mockMvc.perform(patch("/api/freezes/" + freeze1Id + "/reject")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("REJECTED")))
                .andExpect(jsonPath("$.enrollmentStatus", is("ACTIVE")));

        mockMvc.perform(patch("/api/freezes/" + freeze1Id + "/approve")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isBadRequest());
        mockMvc.perform(patch("/api/freezes/" + freeze1Id + "/resume")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isBadRequest());

        // Request again & approve -> FROZEN
        MvcResult f2Res = mockMvc.perform(post("/api/enrollments/" + enrollment1Id + "/freeze")
                        .header("Authorization", "Bearer " + learner1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Family travel\",\"startDate\":\"" + LocalDate.now() + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        Long freeze2Id = objectMapper.readTree(f2Res.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/freezes/" + freeze2Id + "/approve")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("APPROVED")))
                .andExpect(jsonPath("$.enrollmentStatus", is("FROZEN")));

        // Cannot request another freeze while frozen -> 409
        mockMvc.perform(post("/api/enrollments/" + enrollment1Id + "/freeze")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Another\",\"startDate\":\"" + LocalDate.now() + "\"}"))
                .andExpect(status().isConflict());

        // Frozen enrollment cannot schedule new lesson
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "enrollmentId", enrollment1Id,
                                "instructorId", instId,
                                "vehicleId", carId,
                                "lessonDate", nextMonday.toString(),
                                "startTime", "09:00",
                                "pickupRequired", false
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Course is currently frozen.")));

        // Previous progress remains untouched
        mockMvc.perform(get("/api/learners/" + learner1Id + "/progress")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedLessons", is(1)));

        // Resume course -> COMPLETED & ACTIVE -> new lesson can be booked again
        mockMvc.perform(patch("/api/freezes/" + freeze2Id + "/resume")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("COMPLETED")))
                .andExpect(jsonPath("$.enrollmentStatus", is("ACTIVE")));

        createLesson(learner1Id, enrollment1Id, instId, carId, nextMonday, "10:00");
    }

    private User createTestUser(String fullName, String email, Role role) {
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone("9600000" + Math.abs(email.hashCode() % 1000));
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

    private Long createInstructor(Long userId, String code, String name, String phone) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/instructors")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "employeeCode", code,
                                "fullName", name,
                                "phone", phone,
                                "experienceYears", 4,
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

    private Long createLearner(Long userId, String name, String email, String phone) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "fullName", name,
                                "email", email,
                                "phone", phone,
                                "vehiclePreference", "CAR",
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
