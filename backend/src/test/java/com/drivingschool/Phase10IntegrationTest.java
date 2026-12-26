package com.drivingschool;

import static org.hamcrest.Matchers.closeTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.dto.OwnerDashboardResponse;
import com.drivingschool.dto.ReportDtos.LessonReport;
import com.drivingschool.entity.Course;
import com.drivingschool.entity.Enquiry;
import com.drivingschool.entity.EnquirySource;
import com.drivingschool.entity.EnquiryStatus;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.EnquiryRepository;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.InstructorRepository;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.RtoTestRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.repository.VehicleRepository;
import com.drivingschool.service.DashboardService;
import com.drivingschool.service.ReportService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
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
class Phase10IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private EnquiryRepository enquiryRepository;
    @Autowired private RtoTestRepository rtoTestRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private LearnerRepository learnerRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private InstructorRepository instructorRepository;
    @Autowired private VehicleRepository vehicleRepository;
    @Autowired private DashboardService dashboardService;
    @Autowired private ReportService reportService;
    @Autowired private PasswordEncoder passwordEncoder;

    private OwnerDashboardResponse baselineDashboard;
    private LessonReport baselineLessons;

    private String ownerToken;
    private String staffToken;
    private String instructorToken;
    private String learnerToken;

    private Long learner1Id;
    private Long learner2Id;
    private Long enrollment1Id;
    private Long instId;
    private Long carId;

    @BeforeEach
    void setUp() throws Exception {
        baselineDashboard = dashboardService.getOwnerDashboard();
        baselineLessons = reportService.getLessonReport(null, null, null);
        createTestUser("P10 Owner", "p10.owner@driveeaze.test", Role.OWNER);
        createTestUser("P10 Staff", "p10.staff@driveeaze.test", Role.STAFF);
        User instUser = createTestUser("P10 Inst", "p10.inst@driveeaze.test", Role.INSTRUCTOR);
        User l1User = createTestUser("P10 Vikram", "p10.vikram@driveeaze.test", Role.LEARNER);
        User l2User = createTestUser("P10 Pooja", "p10.pooja@driveeaze.test", Role.LEARNER);

        ownerToken = login("p10.owner@driveeaze.test");
        staffToken = login("p10.staff@driveeaze.test");
        instructorToken = login("p10.inst@driveeaze.test");
        learnerToken = login("p10.vikram@driveeaze.test");

        instId = createInstructor(instUser.getId());
        for (DayOfWeek dow : DayOfWeek.values()) {
            createAvailability(instId, dow.name(), "06:00", "20:00");
        }
        carId = createVehicle("MH10P1001");

        learner1Id = createLearner(l1User.getId(), "P10 Vikram", "p10.vikram@driveeaze.test", "9011001001");
        learner2Id = createLearner(l2User.getId(), "P10 Pooja", "p10.pooja@driveeaze.test", "9011001002");

        Course carCourse = courseRepository.findAll().stream()
                .filter(c -> "CAR".equalsIgnoreCase(c.getVehicleType()) && c.getPrice().doubleValue() == 7500.0)
                .findFirst()
                .orElseThrow();

        enrollment1Id = createEnrollment(learner1Id, carCourse.getId(), 7500.0);
        createEnrollment(learner2Id, carCourse.getId(), 7500.0);
    }

    @Test
    void emptyPassRateAndZeroEnquiriesHandledSafely() throws Exception {
        // Clear enquiries / rto tests inside transaction to verify zero-division safety
        rtoTestRepository.deleteAll();
        enquiryRepository.deleteAll();

        mockMvc.perform(get("/api/reports/enquiries")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalEnquiries", is(0)))
                .andExpect(jsonPath("$.conversionRate", is(0.0)));

        mockMvc.perform(get("/api/reports/rto/pass-rate")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstAttemptTotal", is(0)))
                .andExpect(jsonPath("$.passRate", is(0.0)));
    }

    @Test
    void ownerDashboardReportsExpensesAndAuthorizationWorkEndToEnd() throws Exception {
        LocalDate today = LocalDate.now();
        LocalDate nextMonday = today.with(TemporalAdjusters.next(DayOfWeek.MONDAY));

        // Enquiries (1 NEW, 1 ENROLLED -> 50% conversion)
        saveEnquiry("E1", "9100000001", EnquiryStatus.NEW);
        saveEnquiry("E2", "9100000002", EnquiryStatus.ENROLLED);

        // Today lesson (persisted as morning slot, then completed via progress API) + Future lesson (SCHEDULED)
        Long todayLessonId = saveTodayLesson(learner1Id, enrollment1Id, instId, carId, today, LocalTime.of(8, 0));
        mockMvc.perform(post("/api/lessons/" + todayLessonId + "/progress")
                        .header("Authorization", "Bearer " + instructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"performanceRating\":5,\"attendanceStatus\":\"PRESENT\"}"))
                .andExpect(status().isCreated());
        createLesson(learner2Id, enrollment1Id, instId, carId, nextMonday, "10:00");

        // Payment: 5000 paid this month (leaving 2500 + 7500 = 10000 pending)
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "enrollmentId", enrollment1Id,
                                "amount", 5000,
                                "paymentMethod", "UPI",
                                "paymentType", "COURSE_FEE",
                                "transactionReference", "UPI-P10-001",
                                "paymentDate", today.toString()
                        ))))
                .andExpect(status().isCreated());

        // Expenses: add 2 expenses this month, delete 1 -> remaining 1200.00
        mockMvc.perform(post("/api/expenses")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "category", "FUEL",
                                "amount", 1200,
                                "description", "Diesel refill",
                                "expenseDate", today.toString()
                        ))))
                .andExpect(status().isCreated());

        MvcResult exp2Res = mockMvc.perform(post("/api/expenses")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "category", "OTHER",
                                "amount", 300,
                                "description", "Temp expense",
                                "expenseDate", today.toString()
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long exp2Id = objectMapper.readTree(exp2Res.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(delete("/api/expenses/" + exp2Id)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());

        // Licences + RTO tests (learner1 first attempt PASSED, learner2 first attempt FAILED -> 50% pass rate)
        createEligibleLicence(learner1Id, "MH10LIC01", today.plusDays(10));
        createEligibleLicence(learner2Id, "MH10LIC02", today.plusDays(100));

        Long t1 = createRtoTest(learner1Id, today.plusDays(1));
        completeAndResultRtoTest(t1, today.plusDays(1), "PASSED");
        Long t2 = createRtoTest(learner2Id, today.plusDays(2));
        completeAndResultRtoTest(t2, today.plusDays(2), "FAILED");

        // Authorization checks
        mockMvc.perform(get("/api/dashboard/owner")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/dashboard/owner")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/reports/payments")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/expenses")
                        .header("Authorization", "Bearer " + instructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category\":\"FUEL\",\"amount\":100,\"description\":\"x\"}"))
                .andExpect(status().isForbidden());

        // Owner dashboard summary
        mockMvc.perform(get("/api/dashboard/owner")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalLearners", is((int) (baselineDashboard.totalLearners() + 2))))
                .andExpect(jsonPath("$.activeLearners", is((int) (baselineDashboard.activeLearners() + 2))))
                .andExpect(jsonPath("$.newEnquiries", is((int) (baselineDashboard.newEnquiries() + 1))))
                .andExpect(jsonPath("$.todayLessons", is((int) (baselineDashboard.todayLessons() + 1))))
                .andExpect(jsonPath("$.completedLessons", is((int) (baselineDashboard.completedLessons() + 1))))
                .andExpect(jsonPath("$.monthlyRevenue", closeTo(baselineDashboard.monthlyRevenue().doubleValue() + 5000.0, 0.01)))
                .andExpect(jsonPath("$.monthlyExpenses", closeTo(baselineDashboard.monthlyExpenses().doubleValue() + 1200.0, 0.01)))
                .andExpect(jsonPath("$.pendingPayments", closeTo(baselineDashboard.pendingPayments().doubleValue() + 10000.0, 0.01)))
                .andExpect(jsonPath("$.expiringLicences", is((int) (baselineDashboard.expiringLicences() + 1))));

        // Today lessons endpoint works for owner & instructor
        mockMvc.perform(get("/api/dashboard/today-lessons")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // Reports assertions
        mockMvc.perform(get("/api/reports/learners")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalLearners", is((int) (baselineDashboard.totalLearners() + 2))))
                .andExpect(jsonPath("$.activeLearners", is((int) (baselineDashboard.activeLearners() + 2))));

        mockMvc.perform(get("/api/reports/enquiries")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalEnquiries", greaterThanOrEqualTo(2)));

        mockMvc.perform(get("/api/reports/lessons")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalLessons", is((int) (baselineLessons.totalLessons() + 2))))
                .andExpect(jsonPath("$.completedLessons", is((int) (baselineLessons.completedLessons() + 1))))
                .andExpect(jsonPath("$.scheduledLessons", is((int) (baselineLessons.scheduledLessons() + 1))));

        mockMvc.perform(get("/api/reports/payments")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paidAmount", closeTo(baselineDashboard.monthlyRevenue().doubleValue() + 5000.0, 0.01)))
                .andExpect(jsonPath("$.pendingAmount", closeTo(baselineDashboard.pendingPayments().doubleValue() + 10000.0, 0.01)));

        mockMvc.perform(get("/api/reports/revenue/monthly")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[5].revenue", closeTo(5000.0, 0.01)));

        mockMvc.perform(get("/api/reports/expenses/monthly")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[5].expense", closeTo(1200.0, 0.01)));

        mockMvc.perform(get("/api/reports/courses")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].courseName", hasItem("Car Learner")));

        mockMvc.perform(get("/api/reports/vehicles")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.vehicleNumber=='MH10P1001')].totalLessons", hasItem(2)));

        mockMvc.perform(get("/api/reports/licences")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeLicences", is(1)))
                .andExpect(jsonPath("$.expiringLicences", is(1)))
                .andExpect(jsonPath("$.passedTests", is(1)))
                .andExpect(jsonPath("$.failedTests", is(1)));

        mockMvc.perform(get("/api/reports/fraud")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openAlerts", greaterThanOrEqualTo(0)));

        mockMvc.perform(get("/api/reports/rto/pass-rate")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstAttemptTotal", is(2)))
                .andExpect(jsonPath("$.firstAttemptPassed", is(1)))
                .andExpect(jsonPath("$.passRate", closeTo(50.0, 0.01)));
    }

    private Long saveTodayLesson(
            Long lId, Long eId, Long iId, Long vId, LocalDate date, LocalTime start
    ) {
        Lesson lesson = new Lesson();
        lesson.setLearner(learnerRepository.findById(lId).orElseThrow());
        lesson.setEnrollment(enrollmentRepository.findById(eId).orElseThrow());
        lesson.setInstructor(instructorRepository.findById(iId).orElseThrow());
        lesson.setVehicle(vehicleRepository.findById(vId).orElseThrow());
        lesson.setLessonDate(date);
        lesson.setStartTime(start);
        lesson.setEndTime(start.plusMinutes(45));
        lesson.setDurationMinutes(45);
        lesson.setStatus(LessonStatus.SCHEDULED);
        lesson.setPickupRequired(false);
        return lessonRepository.save(lesson).getId();
    }

    private void saveEnquiry(String name, String phone, EnquiryStatus status) {
        Enquiry e = new Enquiry();
        e.setName(name);
        e.setPhone(phone);
        e.setCourseInterested("Car Learner");
        e.setVehicleType("CAR");
        e.setSource(EnquirySource.WALK_IN);
        e.setStatus(status);
        enquiryRepository.save(e);
    }

    private void createEligibleLicence(Long learnerId, String num, LocalDate expiry) throws Exception {
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "licenceNumber", num,
                                "issueDate", LocalDate.now().minusDays(40).toString(),
                                "expiryDate", expiry.toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isCreated());
    }

    private Long createRtoTest(Long learnerId, LocalDate date) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/rto-tests")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "testDate", date.toString(),
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune RTO"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private void completeAndResultRtoTest(Long testId, LocalDate date, String result) throws Exception {
        mockMvc.perform(put("/api/rto-tests/" + testId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "testDate", date.toString(),
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune RTO",
                                "status", "COMPLETED"
                        ))))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/rto-tests/" + testId + "/result")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"" + result + "\"}"))
                .andExpect(status().isOk());
    }

    private User createTestUser(String fullName, String email, Role role) {
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone("900000" + Math.abs(email.hashCode() % 10000));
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
                                "employeeCode", "P10-I1",
                                "fullName", "P10 Inst",
                                "phone", "9000001001",
                                "experienceYears", 5,
                                "preferredShift", "FULL_DAY",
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

    private Long createVehicle(String number) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/vehicles")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleNumber", number,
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
