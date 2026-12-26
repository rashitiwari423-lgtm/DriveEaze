package com.drivingschool;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.dto.ReportDtos.LearnerReport;
import com.drivingschool.entity.Course;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.service.ReportService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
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
class Phase11IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private ReportService reportService;
    @Autowired private PasswordEncoder passwordEncoder;

    private String ownerToken;
    private String staffToken;
    private String instructorToken;
    private String learnerToken;

    @BeforeEach
    void setUp() throws Exception {
        createTestUser("P11 Owner", "p11.owner@driveeaze.test", Role.OWNER);
        createTestUser("P11 Staff", "p11.staff@driveeaze.test", Role.STAFF);
        User instUser = createTestUser("P11 Inst", "p11.inst@driveeaze.test", Role.INSTRUCTOR);
        User lUser = createTestUser("P11 Nidhi", "p11.nidhi@driveeaze.test", Role.LEARNER);

        ownerToken = login("p11.owner@driveeaze.test");
        staffToken = login("p11.staff@driveeaze.test");
        instructorToken = login("p11.inst@driveeaze.test");
        learnerToken = login("p11.nidhi@driveeaze.test");

        createInstructor(instUser.getId());
        Long learnerId = createLearner(lUser.getId());
        Course carCourse = courseRepository.findAll().stream()
                .filter(c -> "CAR".equalsIgnoreCase(c.getVehicleType()) && c.getPrice().doubleValue() == 7500.0)
                .findFirst()
                .orElseThrow();
        Long enrollmentId = createEnrollment(learnerId, carCourse.getId(), 7500.0);

        // Seed revenue (5000), expense (1200), expiring licence (in 10 days)
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "enrollmentId", enrollmentId,
                                "amount", 5000,
                                "paymentMethod", "UPI",
                                "paymentType", "COURSE_FEE",
                                "transactionReference", "UPI-P11-001",
                                "paymentDate", LocalDate.now().toString()
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/expenses")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "category", "FUEL",
                                "amount", 1200,
                                "description", "Fuel",
                                "expenseDate", LocalDate.now().toString()
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "licenceNumber", "MH11LIC01",
                                "issueDate", LocalDate.now().minusDays(40).toString(),
                                "expiryDate", LocalDate.now().plusDays(10).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isCreated());
    }

    @Test
    void chatIntentsValidationAndAuthorizationWork() throws Exception {
        // Revenue
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How much did we earn this month?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("5,000")));

        // Ambiguous revenue question asks for period
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How much did we earn?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("specify a period")));

        // Expenses
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How much did we spend this month?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("1,200")));

        // Learners
        LearnerReport lr = reportService.getLearnerReport();
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How many active learners are there?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString(
                        lr.totalLearners() + " learners in the system, of which " + lr.activeLearners() + " are active"
                )));

        // Licences
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How many licences expire soon?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("1 expiring licence")));

        // Fraud alerts
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How many fraud alerts are open?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("0 open suspicious-activity alerts")));

        // Course revenue
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"Which course earned the most?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("Car Learner")));

        // Unsupported
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"Tell me a joke.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", is(
                        "I can currently help with revenue, expenses, learners, enquiries, payments, courses, licences, RTO tests, vehicles and fraud alerts."
                )));

        // Empty message -> 400
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"\"}"))
                .andExpect(status().isBadRequest());

        // Authorization checks:
        // Learner -> 403
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How many active learners are there?\"}"))
                .andExpect(status().isForbidden());

        // Staff blocked from owner revenue question -> 403
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How much did we earn this month?\"}"))
                .andExpect(status().isForbidden());

        // Instructor allowed own schedule, blocked from revenue -> 200 / 403
        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + instructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"What are my lessons today?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("0 lesson(s) scheduled for today")));

        mockMvc.perform(post("/api/chat")
                        .header("Authorization", "Bearer " + instructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How many fraud alerts are open?\"}"))
                .andExpect(status().isForbidden());
    }

    private User createTestUser(String fullName, String email, Role role) {
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone("911000" + Math.abs(email.hashCode() % 10000));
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

    private void createInstructor(Long userId) throws Exception {
        mockMvc.perform(post("/api/instructors")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "employeeCode", "P11-I1",
                                "fullName", "P11 Inst",
                                "phone", "9110001001",
                                "experienceYears", 4,
                                "preferredShift", "MORNING",
                                "skills", List.of("CAR")
                        ))))
                .andExpect(status().isCreated());
    }

    private Long createLearner(Long userId) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "fullName", "P11 Nidhi",
                                "email", "p11.nidhi@driveeaze.test",
                                "phone", "9110001002",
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
