package com.drivingschool.config;

import com.drivingschool.entity.AlertSeverity;
import com.drivingschool.entity.AlertStatus;
import com.drivingschool.entity.AttendanceStatus;
import com.drivingschool.entity.BreakdownSeverity;
import com.drivingschool.entity.BreakdownStatus;
import com.drivingschool.entity.Course;
import com.drivingschool.entity.CourseFreeze;
import com.drivingschool.entity.Enquiry;
import com.drivingschool.entity.EnquirySource;
import com.drivingschool.entity.EnquiryStatus;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.Expense;
import com.drivingschool.entity.ExpenseCategory;
import com.drivingschool.entity.FraudAlert;
import com.drivingschool.entity.FraudAlertType;
import com.drivingschool.entity.FreezeStatus;
import com.drivingschool.entity.Instructor;
import com.drivingschool.entity.InstructorAvailability;
import com.drivingschool.entity.InstructorLeave;
import com.drivingschool.entity.InstructorSkill;
import com.drivingschool.entity.InstructorStatus;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.LearnerLicence;
import com.drivingschool.entity.LearnerSkillProgress;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonProgress;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.LessonVehicleChange;
import com.drivingschool.entity.LicenceStatus;
import com.drivingschool.entity.LicenceType;
import com.drivingschool.entity.Notification;
import com.drivingschool.entity.NotificationType;
import com.drivingschool.entity.Payment;
import com.drivingschool.entity.PaymentMethod;
import com.drivingschool.entity.PaymentType;
import com.drivingschool.entity.PracticeTest;
import com.drivingschool.entity.PracticeTestType;
import com.drivingschool.entity.ProgressShareLink;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.RtoTest;
import com.drivingschool.entity.RtoTestResult;
import com.drivingschool.entity.RtoTestStatus;
import com.drivingschool.entity.RtoTestType;
import com.drivingschool.entity.Skill;
import com.drivingschool.entity.SkillStatus;
import com.drivingschool.entity.User;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.entity.VehicleBreakdown;
import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.entity.VehicleType;
import com.drivingschool.repository.CourseFreezeRepository;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.EnquiryRepository;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.ExpenseRepository;
import com.drivingschool.repository.FraudAlertRepository;
import com.drivingschool.repository.InstructorAvailabilityRepository;
import com.drivingschool.repository.InstructorLeaveRepository;
import com.drivingschool.repository.InstructorRepository;
import com.drivingschool.repository.LearnerLicenceRepository;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.LearnerSkillProgressRepository;
import com.drivingschool.repository.LessonProgressRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.LessonVehicleChangeRepository;
import com.drivingschool.repository.NotificationRepository;
import com.drivingschool.repository.PaymentRepository;
import com.drivingschool.repository.PracticeTestRepository;
import com.drivingschool.repository.ProgressShareLinkRepository;
import com.drivingschool.repository.RtoTestRepository;
import com.drivingschool.repository.SkillRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.repository.VehicleBreakdownRepository;
import com.drivingschool.repository.VehicleRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Opt-in, idempotent development demo-data seeder.
 * Activate only with: APP_DEMO_SEED_ENABLED=true (or --app.demo-seed.enabled=true).
 * Uses synthetic demo records only and hashes passwords via the application PasswordEncoder.
 */
@Component
@ConditionalOnProperty(name = "app.demo-seed.enabled", havingValue = "true")
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    private static final String DEMO_OWNER_EMAIL = "owner@demo.driveeaze.local";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final EnquiryRepository enquiryRepository;
    private final LearnerRepository learnerRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final InstructorRepository instructorRepository;
    private final InstructorAvailabilityRepository availabilityRepository;
    private final InstructorLeaveRepository leaveRepository;
    private final VehicleRepository vehicleRepository;
    private final LessonRepository lessonRepository;
    private final LessonProgressRepository lessonProgressRepository;
    private final SkillRepository skillRepository;
    private final LearnerSkillProgressRepository skillProgressRepository;
    private final PracticeTestRepository practiceTestRepository;
    private final LearnerLicenceRepository licenceRepository;
    private final RtoTestRepository rtoTestRepository;
    private final PaymentRepository paymentRepository;
    private final CourseFreezeRepository freezeRepository;
    private final VehicleBreakdownRepository breakdownRepository;
    private final LessonVehicleChangeRepository vehicleChangeRepository;
    private final FraudAlertRepository fraudAlertRepository;
    private final ExpenseRepository expenseRepository;
    private final NotificationRepository notificationRepository;
    private final ProgressShareLinkRepository shareLinkRepository;
    private final PasswordEncoder passwordEncoder;
    private final String demoPasswordEnv;

    public DemoDataSeeder(
            UserRepository userRepository,
            CourseRepository courseRepository,
            EnquiryRepository enquiryRepository,
            LearnerRepository learnerRepository,
            EnrollmentRepository enrollmentRepository,
            InstructorRepository instructorRepository,
            InstructorAvailabilityRepository availabilityRepository,
            InstructorLeaveRepository leaveRepository,
            VehicleRepository vehicleRepository,
            LessonRepository lessonRepository,
            LessonProgressRepository lessonProgressRepository,
            SkillRepository skillRepository,
            LearnerSkillProgressRepository skillProgressRepository,
            PracticeTestRepository practiceTestRepository,
            LearnerLicenceRepository licenceRepository,
            RtoTestRepository rtoTestRepository,
            PaymentRepository paymentRepository,
            CourseFreezeRepository freezeRepository,
            VehicleBreakdownRepository breakdownRepository,
            LessonVehicleChangeRepository vehicleChangeRepository,
            FraudAlertRepository fraudAlertRepository,
            ExpenseRepository expenseRepository,
            NotificationRepository notificationRepository,
            ProgressShareLinkRepository shareLinkRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.demo-seed.password:}") String demoPasswordEnv
    ) {
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.enquiryRepository = enquiryRepository;
        this.learnerRepository = learnerRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.instructorRepository = instructorRepository;
        this.availabilityRepository = availabilityRepository;
        this.leaveRepository = leaveRepository;
        this.vehicleRepository = vehicleRepository;
        this.lessonRepository = lessonRepository;
        this.lessonProgressRepository = lessonProgressRepository;
        this.skillRepository = skillRepository;
        this.skillProgressRepository = skillProgressRepository;
        this.practiceTestRepository = practiceTestRepository;
        this.licenceRepository = licenceRepository;
        this.rtoTestRepository = rtoTestRepository;
        this.paymentRepository = paymentRepository;
        this.freezeRepository = freezeRepository;
        this.breakdownRepository = breakdownRepository;
        this.vehicleChangeRepository = vehicleChangeRepository;
        this.fraudAlertRepository = fraudAlertRepository;
        this.expenseRepository = expenseRepository;
        this.notificationRepository = notificationRepository;
        this.shareLinkRepository = shareLinkRepository;
        this.passwordEncoder = passwordEncoder;
        this.demoPasswordEnv = demoPasswordEnv;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userRepository.existsByEmailIgnoreCase(DEMO_OWNER_EMAIL)) {
            log.info("Demo data already seeded ({} exists). Skipping duplicate inserts.", DEMO_OWNER_EMAIL);
            return;
        }

        // Never hardcode plaintext credentials in source code.
        String rawSeedSecret = (demoPasswordEnv != null && !demoPasswordEnv.isBlank())
                ? demoPasswordEnv
                : UUID.randomUUID().toString();
        String encodedPassword = passwordEncoder.encode(rawSeedSecret);

        LocalDate today = LocalDate.now();
        Instant now = Instant.now();

        // 1. Ensure 4 standard courses exist without duplicating
        Course twoWheeler = ensureCourse("Two-Wheeler", "Basic two-wheeler balance, traffic rules, and road practice.",
                "TWO_WHEELER", "3500.00", 10, 30, 2, 0, false);
        Course carLearner = ensureCourse("Car Learner", "Complete 4-wheeler driving program with theory and dual-control road practice.",
                "CAR", "7500.00", 20, 45, 4, 2, false);
        Course carLicence = ensureCourse("Car + Licence", "Full 4-wheeler training package including learner and driving licence assistance.",
                "CAR", "10500.00", 20, 45, 4, 2, true);
        Course refresher = ensureCourse("Refresher", "Single confidence-building driving session priced per lesson for licence holders.",
                "CAR", "700.00", 1, 60, 0, 0, false);

        // 2. Demo Users (1 OWNER, 2 STAFF, 4 INSTRUCTORS, 12 LEARNERS)
        User demoOwner = ensureUser("Demo Owner", DEMO_OWNER_EMAIL, "9000000001", Role.OWNER, encodedPassword);
        ensureUser("Admin Staff", "staff1@demo.driveeaze.local", "9000000002", Role.STAFF, encodedPassword);
        ensureUser("Reception Staff", "staff2@demo.driveeaze.local", "9000000003", Role.STAFF, encodedPassword);

        String[][] instSpecs = {
            {"Amit Sharma", "amit@demo.driveeaze.local", "9000000101", "DEMO-INS-01", "7", "MORNING", "BOTH"},
            {"Neha Verma", "neha@demo.driveeaze.local", "9000000102", "DEMO-INS-02", "5", "FULL_DAY", "CAR"},
            {"Rohit Singh", "rohit@demo.driveeaze.local", "9000000103", "DEMO-INS-03", "6", "EVENING", "BOTH"},
            {"Priya Gupta", "priya@demo.driveeaze.local", "9000000104", "DEMO-INS-04", "4", "MORNING", "TWO_WHEELER"},
        };
        List<Instructor> instructors = new ArrayList<>();
        for (String[] s : instSpecs) {
            User iu = ensureUser(s[0], s[1], s[2], Role.INSTRUCTOR, encodedPassword);
            Instructor inst = ensureInstructor(iu, s[3], s[0], s[2], Integer.parseInt(s[4]), s[5], s[6]);
            instructors.add(inst);
        }

        // Leave dates for realistic scheduling context
        addLeaveIfMissing(instructors.get(1), today.plusDays(9), "Personal leave");
        addLeaveIfMissing(instructors.get(3), today.plusDays(12), "Medical appointment");

        // 3. Vehicles (5 cars, 3 scooters — unique plates MH12DE1001..1005 & MH12DE2001..2003)
        List<Vehicle> cars = List.of(
                ensureVehicle("MH12DE1001", "Car 1 — Maruti Swift Dual", VehicleType.CAR, "PETROL", VehicleStatus.AVAILABLE),
                ensureVehicle("MH12DE1002", "Car 2 — Hyundai i20 Dual", VehicleType.CAR, "PETROL", VehicleStatus.BOOKED),
                ensureVehicle("MH12DE1003", "Car 3 — Tata Altroz Dual", VehicleType.CAR, "PETROL", VehicleStatus.AVAILABLE),
                ensureVehicle("MH12DE1004", "Car 4 — Maruti Baleno Dual", VehicleType.CAR, "CNG", VehicleStatus.MAINTENANCE),
                ensureVehicle("MH12DE1005", "Car 5 — Honda Amaze Dual", VehicleType.CAR, "PETROL", VehicleStatus.AVAILABLE)
        );
        List<Vehicle> scooters = List.of(
                ensureVehicle("MH12DE2001", "Scooter 1 — Honda Activa 6G", VehicleType.SCOOTER, "PETROL", VehicleStatus.AVAILABLE),
                ensureVehicle("MH12DE2002", "Scooter 2 — TVS Jupiter", VehicleType.SCOOTER, "PETROL", VehicleStatus.BOOKED),
                ensureVehicle("MH12DE2003", "Scooter 3 — Suzuki Access", VehicleType.SCOOTER, "PETROL", VehicleStatus.AVAILABLE)
        );

        // 4. Learners (12 demo learners)
        String[][] learnerSpecs = {
            {"Aarav Mehta", "aarav@demo.driveeaze.local", "9100000001", "CAR", "Kothrud, Pune", "1999-03-14"},
            {"Riya Sharma", "riya@demo.driveeaze.local", "9100000002", "CAR", "Baner, Pune", "2001-07-22"},
            {"Ananya Singh", "ananya@demo.driveeaze.local", "9100000003", "TWO_WHEELER", "Aundh, Pune", "2002-11-05"},
            {"Kabir Joshi", "kabir@demo.driveeaze.local", "9100000004", "CAR", "Wakad, Pune", "1997-01-19"},
            {"Meera Nair", "meera@demo.driveeaze.local", "9100000005", "CAR", "Viman Nagar, Pune", "2000-06-30"},
            {"Rohan Kulkarni", "rohan@demo.driveeaze.local", "9100000006", "TWO_WHEELER", "Hinjewadi, Pune", "2003-02-11"},
            {"Diya Patel", "diya@demo.driveeaze.local", "9100000007", "CAR", "Kharadi, Pune", "1998-09-08"},
            {"Vikram Rao", "vikram@demo.driveeaze.local", "9100000008", "CAR", "Hadapsar, Pune", "1995-12-25"},
            {"Sneha Iyer", "sneha@demo.driveeaze.local", "9100000009", "TWO_WHEELER", "Shivajinagar, Pune", "2001-04-17"},
            {"Arjun Desai", "arjun@demo.driveeaze.local", "9100000010", "CAR", "Pimpri, Pune", "1996-08-03"},
            {"Ishita Verma", "ishita@demo.driveeaze.local", "9100000011", "CAR", "Kalyani Nagar, Pune", "2000-10-29"},
            {"Siddharth Menon", "siddharth@demo.driveeaze.local", "9100000012", "CAR", "Deccan, Pune", "1994-05-12"},
        };
        List<User> learnerUsers = new ArrayList<>();
        List<Learner> learners = new ArrayList<>();
        for (int i = 0; i < learnerSpecs.length; i++) {
            String[] s = learnerSpecs[i];
            User lu = ensureUser(s[0], s[1], s[2], Role.LEARNER, encodedPassword);
            learnerUsers.add(lu);
            learners.add(ensureLearner(lu, s[0], s[1], s[2], s[3], s[4], LocalDate.parse(s[5]), "92000000" + String.format("%02d", i + 1)));
        }

        // 5. Enquiries (15 spanning all statuses and sources)
        EnquiryStatus[] eqStatuses = {
            EnquiryStatus.NEW, EnquiryStatus.NEW, EnquiryStatus.NEW,
            EnquiryStatus.CONTACTED, EnquiryStatus.CONTACTED, EnquiryStatus.CONTACTED,
            EnquiryStatus.TRIAL_SCHEDULED, EnquiryStatus.TRIAL_SCHEDULED,
            EnquiryStatus.TRIAL_COMPLETED, EnquiryStatus.TRIAL_COMPLETED,
            EnquiryStatus.ENROLLED, EnquiryStatus.ENROLLED, EnquiryStatus.ENROLLED,
            EnquiryStatus.LOST, EnquiryStatus.LOST
        };
        EnquirySource[] eqSources = {
            EnquirySource.CALL, EnquirySource.WALK_IN, EnquirySource.WHATSAPP,
            EnquirySource.WEBSITE, EnquirySource.REFERRAL
        };
        String[] eqNames = {
            "Tanvi Bhat", "Karan Malhotra", "Nisha Reddy", "Dev Kapoor", "Pooja Jain",
            "Nikhil Sen", "Aisha Khan", "Varun Bose", "Kritika Das", "Harsh Tiwari",
            "Aarav Mehta", "Riya Sharma", "Ananya Singh", "Manav Roy", "Shruti Nair"
        };
        List<Enquiry> enquiries = new ArrayList<>();
        for (int i = 0; i < eqNames.length; i++) {
            Enquiry enq = new Enquiry();
            enq.setName(eqNames[i]);
            enq.setEmail("enquiry" + (i + 1) + "@demo.driveeaze.local");
            enq.setPhone("93000000" + String.format("%02d", i + 1));
            boolean scooter = (i % 3 == 2);
            enq.setCourseInterested(scooter ? twoWheeler.getName() : (i % 2 == 0 ? carLearner.getName() : carLicence.getName()));
            enq.setVehicleType(scooter ? "TWO_WHEELER" : "CAR");
            enq.setPreferredTime(i % 2 == 0 ? "Morning 7-9 AM" : "Evening 5-7 PM");
            enq.setPickupRequired(i % 2 == 0);
            enq.setSource(eqSources[i % eqSources.length]);
            enq.setStatus(eqStatuses[i]);
            enq.setFollowUpDate(today.plusDays((i % 7) - 2));
            enq.setNotes("Demo enquiry #" + (i + 1) + " interested in practical training.");
            if (eqStatuses[i] == EnquiryStatus.ENROLLED) {
                enq.setConvertedLearner(learners.get(i - 10));
            }
            enquiries.add(enquiryRepository.save(enq));
        }

        // 6. Enrollments (7 ACTIVE, 3 COMPLETED, 2 FROZEN)
        Course[] assignedCourses = {
            carLearner, carLicence, twoWheeler, carLearner, carLicence, twoWheeler,
            carLearner, carLicence, twoWheeler, refresher, carLearner, carLicence
        };
        EnrollmentStatus[] enrStatuses = {
            EnrollmentStatus.ACTIVE, EnrollmentStatus.ACTIVE, EnrollmentStatus.ACTIVE,
            EnrollmentStatus.ACTIVE, EnrollmentStatus.ACTIVE, EnrollmentStatus.ACTIVE,
            EnrollmentStatus.ACTIVE,
            EnrollmentStatus.COMPLETED, EnrollmentStatus.COMPLETED, EnrollmentStatus.COMPLETED,
            EnrollmentStatus.FROZEN, EnrollmentStatus.FROZEN
        };
        int[] completedCounts = {6, 8, 4, 5, 3, 2, 1, 20, 10, 1, 4, 2};
        List<Enrollment> enrollments = new ArrayList<>();
        for (int i = 0; i < learners.size(); i++) {
            Course c = assignedCourses[i];
            Enrollment enr = new Enrollment();
            enr.setLearner(learners.get(i));
            enr.setCourse(c);
            if (i < 3) {
                enr.setSourceEnquiry(enquiries.get(10 + i));
            }
            enr.setEnrollmentDate(today.minusDays(45 - (i * 2L)));
            enr.setStartDate(today.minusDays(42 - (i * 2L)));
            enr.setExpectedEndDate(today.plusDays(20 + i));
            enr.setStatus(enrStatuses[i]);
            enr.setTotalLessons(c.getTotalLessons());
            int comp = Math.min(completedCounts[i], c.getTotalLessons());
            enr.setCompletedLessons(comp);
            enr.setRemainingLessons(c.getTotalLessons() - comp);
            enr.setAgreedFee(c.getPrice());
            enrollments.add(enrollmentRepository.save(enr));
        }

        // 7. Lessons (28 conflict-free lessons across recent past and upcoming dates)
        String[] topicsPool = {
            "Steering Control", "Braking", "Gear Shifting", "Reverse Parking",
            "Hill Start", "Turning", "Road Signs", "Lane Discipline", "Traffic Awareness"
        };
        String[] improvePool = {
            "Mirror checks", "Clutch smoothness", "Parking alignment", "Lane discipline", "Speed judgment"
        };
        String[] comments = {
            "Good improvement in braking and turning.",
            "Confident steering control in moderate traffic.",
            "Needs smoother clutch release during hill starts.",
            "Maintained safe following distance throughout the session.",
            "Improved reverse bay parking accuracy significantly."
        };

        List<Lesson> createdLessons = new ArrayList<>();
        // Each lesson i uses a strictly unique day offset & time slot so zero overlap can ever occur.
        for (int i = 0; i < 28; i++) {
            int learnerIdx = i % 10; // avoid creating lessons for the 2 FROZEN enrollments (idx 10, 11)
            Enrollment enr = enrollments.get(learnerIdx);
            Course c = enr.getCourse();
            boolean isScooter = "TWO_WHEELER".equalsIgnoreCase(c.getVehicleType());

            Instructor inst = isScooter
                    ? (i % 2 == 0 ? instructors.get(3) : instructors.get(0))
                    : (i % 3 == 0 ? instructors.get(0) : i % 3 == 1 ? instructors.get(1) : instructors.get(2));
            Vehicle veh = isScooter
                    ? scooters.get(i % 2 == 0 ? 0 : 2)
                    : cars.get(i % 2 == 0 ? 0 : i % 3 == 1 ? 2 : 4);

            // Spread from 14 days ago to 13 days ahead, distinct hour slot per lesson
            LocalDate lDate = today.plusDays(i - 14);
            LocalTime start = LocalTime.of((i % 2 == 0) ? 7 + (i % 4) : 16 + (i % 3), 0);
            LocalTime end = start.plusMinutes(c.getLessonDurationMinutes());

            LessonStatus status;
            if (i < 13) {
                status = LessonStatus.COMPLETED;
            } else if (i == 13 || i == 14) {
                status = LessonStatus.CANCELLED;
            } else if (i == 15 || i == 16 || i == 17) {
                status = LessonStatus.RESCHEDULED;
            } else {
                status = LessonStatus.SCHEDULED;
            }

            Lesson les = new Lesson();
            les.setLessonNumber("DEMO-LES-" + String.format("%04d", i + 1));
            les.setLearner(enr.getLearner());
            les.setEnrollment(enr);
            les.setInstructor(inst);
            les.setVehicle(veh);
            les.setLessonDate(lDate);
            les.setStartTime(start);
            les.setEndTime(end);
            les.setDurationMinutes(c.getLessonDurationMinutes());
            les.setStatus(status);
            les.setPickupRequired(i % 2 == 0);
            les.setPickupLocation(enr.getLearner().getPickupLocation());
            les.setNotes("Demo training session #" + (i + 1));
            if (status == LessonStatus.CANCELLED) {
                les.setCancellationReason("Learner requested reschedule due to weather");
                les.setCancelledAt(now.minus(Duration.ofDays(1)));
                les.setCancelledByUserId(demoOwner.getId());
            }
            Lesson savedLes = lessonRepository.save(les);
            createdLessons.add(savedLes);

            // 8. Lesson Progress for every COMPLETED lesson
            if (status == LessonStatus.COMPLETED) {
                LessonProgress lp = new LessonProgress();
                lp.setLesson(savedLes);
                lp.setLearner(savedLes.getLearner());
                lp.setInstructor(savedLes.getInstructor());
                lp.setPerformanceRating(2 + (i % 4)); // 2..5
                lp.setAttendanceStatus(i == 4 ? AttendanceStatus.LATE : i == 9 ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT);
                lp.setPracticedTopics(List.of(topicsPool[i % topicsPool.length], topicsPool[(i + 3) % topicsPool.length]));
                lp.setImprovementAreas(List.of(improvePool[i % improvePool.length]));
                lp.setInstructorComment(comments[i % comments.length]);
                lessonProgressRepository.save(lp);
            }
        }

        // 9. Skill Progress for first 6 learners across existing seeded skills
        List<Skill> allSkills = skillRepository.findByActiveTrueOrderByIdAsc();
        SkillStatus[] skillStates = {SkillStatus.NOT_STARTED, SkillStatus.LEARNING, SkillStatus.IMPROVING, SkillStatus.CONFIDENT};
        int[] skillScoreSamples = {0, 35, 65, 88};
        for (int i = 0; i < 6; i++) {
            Learner l = learners.get(i);
            String desiredType = "TWO_WHEELER".equalsIgnoreCase(l.getVehiclePreference()) ? "TWO_WHEELER" : "CAR";
            int added = 0;
            for (Skill sk : allSkills) {
                if (!sk.getVehicleType().name().equals(desiredType)) continue;
                int pick = (i + added) % 4;
                LearnerSkillProgress sp = new LearnerSkillProgress();
                sp.setLearner(l);
                sp.setSkill(sk);
                sp.setStatus(skillStates[pick]);
                sp.setScore(skillScoreSamples[pick]);
                sp.setInstructorComment("Demo assessment for " + sk.getName());
                skillProgressRepository.save(sp);
                added++;
                if (added >= 6) break;
            }
        }

        // 10. Practice Tests (12 attempts — mixed pass/fail)
        PracticeTestType[] ptTypes = PracticeTestType.values();
        int[] correctCounts = {17, 14, 19, 10, 16, 11, 18, 9, 15, 13, 19, 12};
        for (int i = 0; i < 12; i++) {
            PracticeTest pt = new PracticeTest();
            pt.setLearner(learners.get(i % 8));
            pt.setTestType(ptTypes[i % ptTypes.length]);
            pt.setTotalQuestions(20);
            pt.setCorrectAnswers(correctCounts[i]);
            BigDecimal pct = BigDecimal.valueOf(correctCounts[i] * 100.0 / 20.0).setScale(2, RoundingMode.HALF_UP);
            pt.setScore(pct);
            pt.setPassed(correctCounts[i] >= 12);
            pt.setAttemptedAt(now.minus(Duration.ofDays(20 - i)));
            practiceTestRepository.save(pt);
        }

        // 11. Licences (8 licences: 4 ACTIVE, 3 EXPIRING, 1 EXPIRED)
        List<LearnerLicence> licences = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            Learner l = learners.get(i);
            LearnerLicence lic = new LearnerLicence();
            lic.setLearner(l);
            lic.setLicenceNumber("MH12DEMO" + String.format("%04d", 1001 + i));
            LicenceType type = "TWO_WHEELER".equalsIgnoreCase(l.getVehiclePreference())
                    ? LicenceType.LEARNER_TWO_WHEELER : LicenceType.LEARNER_CAR;
            lic.setLicenceType(type);
            if (i < 4) {
                lic.setIssueDate(today.minusDays(50 + i * 5L));
                lic.setExpiryDate(today.plusDays(110 + i * 10L));
                lic.setEligibilityDate(today.minusDays(20));
                lic.setStatus(LicenceStatus.ACTIVE);
            } else if (i < 7) {
                lic.setIssueDate(today.minusDays(165));
                lic.setExpiryDate(today.plusDays(5 + (i - 4) * 7L));
                lic.setEligibilityDate(today.minusDays(135));
                lic.setStatus(LicenceStatus.EXPIRING);
            } else {
                lic.setIssueDate(today.minusDays(195));
                lic.setExpiryDate(today.minusDays(12));
                lic.setEligibilityDate(today.minusDays(165));
                lic.setStatus(LicenceStatus.EXPIRED);
            }
            licences.add(licenceRepository.save(lic));
        }

        // 12. RTO Tests (9 records across PLANNED, BOOKED, COMPLETED + PASSED/FAILED/PENDING)
        Object[][] rtoSpecs = {
            {0, RtoTestStatus.COMPLETED, RtoTestResult.PASSED, 1, -15, null},
            {1, RtoTestStatus.COMPLETED, RtoTestResult.FAILED, 1, -12, 3},
            {1, RtoTestStatus.COMPLETED, RtoTestResult.PASSED, 2, -2, null},
            {2, RtoTestStatus.COMPLETED, RtoTestResult.PASSED, 1, -7, null},
            {3, RtoTestStatus.BOOKED, RtoTestResult.PENDING, 1, 5, null},
            {4, RtoTestStatus.BOOKED, RtoTestResult.PENDING, 1, 9, null},
            {5, RtoTestStatus.PLANNED, RtoTestResult.PENDING, 1, 14, null},
            {6, RtoTestStatus.COMPLETED, RtoTestResult.FAILED, 1, -4, 2},
            {7, RtoTestStatus.PLANNED, RtoTestResult.PENDING, 1, 18, null},
        };
        for (int i = 0; i < rtoSpecs.length; i++) {
            Object[] sp = rtoSpecs[i];
            int lIdx = (int) sp[0];
            LearnerLicence lic = licences.get(lIdx);
            RtoTest rt = new RtoTest();
            rt.setLearner(learners.get(lIdx));
            rt.setLicence(lic);
            rt.setTestDate(today.plusDays((int) sp[4]));
            rt.setTestTime(LocalTime.of(9 + (i % 4), 30));
            rt.setTestType(lic.getLicenceType() == LicenceType.LEARNER_TWO_WHEELER
                    ? RtoTestType.TWO_WHEELER_TEST : RtoTestType.CAR_DRIVING_TEST);
            rt.setTestCenter(i % 2 == 0 ? "Pune Alandi Road RTO" : "Pimpri-Chinchwad RTO");
            rt.setBookingReference("DEMO-RTO-" + String.format("%04d", i + 1));
            rt.setStatus((RtoTestStatus) sp[1]);
            rt.setResult((RtoTestResult) sp[2]);
            rt.setAttemptNumber((int) sp[3]);
            rt.setRecommendedAdditionalLessons((Integer) sp[5]);
            rt.setNotes("Demo RTO test attempt #" + sp[3]);
            rtoTestRepository.save(rt);
        }

        // 13. Payments (12 records across CASH/CARD/UPI — full & partial, <= agreedFee)
        PaymentMethod[] methods = {PaymentMethod.UPI, PaymentMethod.CASH, PaymentMethod.CARD};
        BigDecimal[] paidAmounts = {
            new BigDecimal("4000.00"), new BigDecimal("6000.00"), new BigDecimal("3500.00"),
            new BigDecimal("5000.00"), new BigDecimal("10500.00"), new BigDecimal("2000.00"),
            new BigDecimal("3000.00"), new BigDecimal("10500.00"), new BigDecimal("3500.00"),
            new BigDecimal("700.00"), new BigDecimal("4000.00"), new BigDecimal("5000.00")
        };
        for (int i = 0; i < 12; i++) {
            Enrollment enr = enrollments.get(i);
            Payment p = new Payment();
            p.setLearner(enr.getLearner());
            p.setEnrollment(enr);
            BigDecimal amt = paidAmounts[i].min(enr.getAgreedFee());
            p.setAmount(amt);
            PaymentMethod m = methods[i % methods.length];
            p.setPaymentMethod(m);
            p.setPaymentType(enr.getCourse().getName().equals("Refresher") ? PaymentType.REFRESHER : PaymentType.COURSE_FEE);
            if (m != PaymentMethod.CASH) {
                p.setTransactionReference("DEMO-" + m.name() + "-" + String.format("%05d", 10001 + i));
            }
            p.setPaymentDate(today.minusDays(i * 2L));
            p.setNotes("Demo fee payment");
            paymentRepository.save(p);
        }

        // 14. Course Freeze Records (2 APPROVED matching FROZEN enrollments + 1 COMPLETED historical)
        CourseFreeze f1 = new CourseFreeze();
        f1.setEnrollment(enrollments.get(10));
        f1.setReason("College final examinations");
        f1.setStartDate(today.minusDays(5));
        f1.setEndDate(today.plusDays(15));
        f1.setStatus(FreezeStatus.APPROVED);
        f1.setApprovedAt(now.minus(Duration.ofDays(5)));
        freezeRepository.save(f1);

        CourseFreeze f2 = new CourseFreeze();
        f2.setEnrollment(enrollments.get(11));
        f2.setReason("Work travel for two weeks");
        f2.setStartDate(today.minusDays(3));
        f2.setEndDate(today.plusDays(11));
        f2.setStatus(FreezeStatus.APPROVED);
        f2.setApprovedAt(now.minus(Duration.ofDays(3)));
        freezeRepository.save(f2);

        CourseFreeze f3 = new CourseFreeze();
        f3.setEnrollment(enrollments.get(0));
        f3.setReason("Short medical rest (resumed)");
        f3.setStartDate(today.minusDays(30));
        f3.setEndDate(today.minusDays(23));
        f3.setStatus(FreezeStatus.COMPLETED);
        f3.setApprovedAt(now.minus(Duration.ofDays(30)));
        f3.setResumedAt(now.minus(Duration.ofDays(23)));
        freezeRepository.save(f3);

        // 15. Vehicle Breakdowns (3 historical — 2 resolved, 1 open) + 1 vehicle replacement record
        createBreakdown("DEMO-BRK-0001", cars.get(3), demoOwner, "Engine issue during idle check",
                BreakdownSeverity.HIGH, BreakdownStatus.OPEN, VehicleStatus.AVAILABLE, null, null);
        createBreakdown("DEMO-BRK-0002", cars.get(0), demoOwner, "Brake inspection & pad replacement",
                BreakdownSeverity.MEDIUM, BreakdownStatus.RESOLVED, VehicleStatus.AVAILABLE,
                now.minus(Duration.ofDays(8)), "Replaced front brake pads.");
        createBreakdown("DEMO-BRK-0003", scooters.get(1), demoOwner, "Battery issue — slow ignition",
                BreakdownSeverity.LOW, BreakdownStatus.RESOLVED, VehicleStatus.AVAILABLE,
                now.minus(Duration.ofDays(4)), "Recharged and checked wiring.");

        LessonVehicleChange vc = new LessonVehicleChange();
        vc.setLesson(createdLessons.get(15));
        vc.setOldVehicle(cars.get(3));
        vc.setNewVehicle(cars.get(0));
        vc.setReason("Replaced due to brake inspection (demo)");
        vc.setChangedBy(demoOwner);
        vc.setChangedAt(now.minus(Duration.ofDays(2)));
        vehicleChangeRepository.save(vc);

        // 16. Fraud / Suspicious Activity Alerts (3 demo alerts)
        createFraudAlert(learners.get(0), createdLessons.get(0), today.minusDays(1),
                FraudAlertType.TOO_MANY_LESSONS, "DEMO: Learner had unusually high lesson count in a single day.",
                AlertSeverity.HIGH, AlertStatus.OPEN, null, null);
        createFraudAlert(learners.get(3), createdLessons.get(3), today.minusDays(3),
                FraudAlertType.MISSING_PROGRESS, "DEMO: Completed lesson flagged for missing instructor feedback check.",
                AlertSeverity.MEDIUM, AlertStatus.REVIEWED, null, null);
        createFraudAlert(learners.get(4), createdLessons.get(5), today.minusDays(6),
                FraudAlertType.SUSPICIOUS_MODIFICATION, "DEMO: Repeated rescheduling detected — reviewed and cleared.",
                AlertSeverity.LOW, AlertStatus.RESOLVED, demoOwner, now.minus(Duration.ofDays(5)));

        // 17. Expenses (10 demo expenses across FUEL, MAINTENANCE, INSTRUCTOR, OTHER)
        Object[][] expSpecs = {
            {ExpenseCategory.FUEL, "4500.00", "Diesel & petrol refill — Fleet week 1", 2},
            {ExpenseCategory.MAINTENANCE, "7200.00", "Car 4 periodic servicing & oil change", 5},
            {ExpenseCategory.INSTRUCTOR, "15000.00", "Instructor monthly stipend batch 1", 7},
            {ExpenseCategory.FUEL, "3800.00", "Petrol refill — Scooters & Cars week 2", 10},
            {ExpenseCategory.OTHER, "2500.00", "Office electricity & Wi-Fi bill", 12},
            {ExpenseCategory.MAINTENANCE, "4100.00", "Brake pad replacement — Car 1", 15},
            {ExpenseCategory.INSTRUCTOR, "14000.00", "Instructor monthly stipend batch 2", 18},
            {ExpenseCategory.FUEL, "4200.00", "CNG & petrol top-up", 21},
            {ExpenseCategory.OTHER, "1800.00", "Printed logbooks & road-sign charts", 25},
            {ExpenseCategory.MAINTENANCE, "3200.00", "Tyre alignment & balancing", 28},
        };
        for (Object[] sp : expSpecs) {
            Expense ex = new Expense();
            ex.setCategory((ExpenseCategory) sp[0]);
            ex.setAmount(new BigDecimal((String) sp[1]));
            ex.setDescription((String) sp[2]);
            ex.setExpenseDate(today.minusDays((int) sp[3]));
            expenseRepository.save(ex);
        }

        // 18. Notifications (4 persisted demo events using existing NotificationType enum)
        createNotification(demoOwner, createdLessons.get(15), NotificationType.VEHICLE_REPLACED,
                "Demo: Vehicle Car 4 replaced with Car 1 for lesson #" + createdLessons.get(15).getId() + ".");
        createNotification(demoOwner, createdLessons.get(16), NotificationType.REPLACEMENT_UNAVAILABLE,
                "Demo: Maintenance check required — verify replacement availability for upcoming slot.");
        createNotification(learnerUsers.get(0), createdLessons.get(15), NotificationType.VEHICLE_REPLACED,
                "Demo: Your upcoming lesson vehicle has been updated to Car 1.");
        createNotification(learnerUsers.get(1), createdLessons.get(18), NotificationType.VEHICLE_REPLACED,
                "Demo: Vehicle assignment confirmed for your next driving lesson.");

        // 19. Progress Share Links (2 demo secure tokens; tokens never logged)
        createShareLink(learners.get(0), now.plus(Duration.ofDays(30)), 4);
        createShareLink(learners.get(1), now.plus(Duration.ofDays(30)), 2);

        log.info("DriveEaze demo data seed complete.");
    }

    private Course ensureCourse(String name, String desc, String vehicleType, String price,
                                int totalLessons, int duration, int theory, int sim, boolean licIncluded) {
        return courseRepository.findAll().stream()
                .filter(c -> c.getName().equalsIgnoreCase(name))
                .findFirst()
                .orElseGet(() -> {
                    Course c = new Course();
                    c.setName(name);
                    c.setDescription(desc);
                    c.setVehicleType(vehicleType);
                    c.setPrice(new BigDecimal(price));
                    c.setTotalLessons(totalLessons);
                    c.setLessonDurationMinutes(duration);
                    c.setTheoryClasses(theory);
                    c.setSimulatorSessions(sim);
                    c.setLicenceServiceIncluded(licIncluded);
                    c.setActive(true);
                    return courseRepository.save(c);
                });
    }

    private User ensureUser(String name, String email, String phone, Role role, String encodedPassword) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            User u = new User();
            u.setFullName(name);
            u.setEmail(email.toLowerCase());
            u.setPhone(phone);
            u.setRole(role);
            u.setPasswordHash(encodedPassword);
            u.setActive(true);
            return userRepository.save(u);
        });
    }

    private Instructor ensureInstructor(User user, String code, String name, String phone,
                                        int exp, String shift, String skillMode) {
        return instructorRepository.findAll().stream()
                .filter(i -> i.getEmployeeCode().equalsIgnoreCase(code))
                .findFirst()
                .orElseGet(() -> {
                    Instructor inst = new Instructor();
                    inst.setUser(user);
                    inst.setEmployeeCode(code);
                    inst.setFullName(name);
                    inst.setPhone(phone);
                    inst.setExperienceYears(exp);
                    inst.setPreferredShift(shift);
                    inst.setStatus(InstructorStatus.ACTIVE);
                    inst.setActive(true);
                    Set<InstructorSkill> skills = EnumSet.noneOf(InstructorSkill.class);
                    if ("BOTH".equals(skillMode) || "CAR".equals(skillMode)) skills.add(InstructorSkill.CAR);
                    if ("BOTH".equals(skillMode) || "TWO_WHEELER".equals(skillMode)) skills.add(InstructorSkill.TWO_WHEELER);
                    inst.setSkills(skills);
                    Instructor saved = instructorRepository.save(inst);

                    for (DayOfWeek day : DayOfWeek.values()) {
                        if (day == DayOfWeek.SUNDAY) continue;
                        InstructorAvailability m = new InstructorAvailability();
                        m.setInstructor(saved);
                        m.setDayOfWeek(day);
                        m.setStartTime(LocalTime.of(6, 0));
                        m.setEndTime(LocalTime.of(12, 0));
                        m.setActive(true);
                        availabilityRepository.save(m);

                        InstructorAvailability e = new InstructorAvailability();
                        e.setInstructor(saved);
                        e.setDayOfWeek(day);
                        e.setStartTime(LocalTime.of(16, 0));
                        e.setEndTime(LocalTime.of(20, 0));
                        e.setActive(true);
                        availabilityRepository.save(e);
                    }
                    return saved;
                });
    }

    private void addLeaveIfMissing(Instructor inst, LocalDate date, String reason) {
        InstructorLeave lv = new InstructorLeave();
        lv.setInstructor(inst);
        lv.setDate(date);
        lv.setReason(reason);
        lv.setActive(true);
        leaveRepository.save(lv);
    }

    private Vehicle ensureVehicle(String number, String model, VehicleType type, String fuel, VehicleStatus status) {
        return vehicleRepository.findAll().stream()
                .filter(v -> v.getVehicleNumber().equalsIgnoreCase(number))
                .findFirst()
                .orElseGet(() -> {
                    Vehicle v = new Vehicle();
                    v.setVehicleNumber(number);
                    v.setModel(model);
                    v.setVehicleType(type);
                    v.setFuelType(fuel);
                    v.setStatus(status);
                    v.setActive(true);
                    return vehicleRepository.save(v);
                });
    }

    private Learner ensureLearner(User user, String name, String email, String phone,
                                  String pref, String pickup, LocalDate dob, String emergency) {
        return learnerRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            Learner l = new Learner();
            l.setUser(user);
            l.setFullName(name);
            l.setEmail(email);
            l.setPhone(phone);
            l.setVehiclePreference(pref);
            l.setPickupLocation(pickup);
            l.setAddress(pickup);
            l.setDateOfBirth(dob);
            l.setEmergencyContact(emergency);
            l.setActive(true);
            return learnerRepository.save(l);
        });
    }

    private void createBreakdown(String number, Vehicle v, User reportedBy, String reason,
                                 BreakdownSeverity severity, BreakdownStatus status,
                                 VehicleStatus prevStatus, Instant resolvedAt, String notes) {
        VehicleBreakdown b = new VehicleBreakdown();
        b.setBreakdownNumber(number);
        b.setVehicle(v);
        b.setReportedBy(reportedBy);
        b.setReason(reason);
        b.setSeverity(severity);
        b.setStatus(status);
        b.setPreviousVehicleStatus(prevStatus);
        b.setReportedAt(resolvedAt != null ? resolvedAt.minus(Duration.ofHours(6)) : Instant.now().minus(Duration.ofDays(1)));
        b.setResolvedAt(resolvedAt);
        b.setResolvedBy(resolvedAt != null ? reportedBy : null);
        b.setResolutionNotes(notes);
        breakdownRepository.save(b);
    }

    private void createFraudAlert(Learner l, Lesson les, LocalDate date, FraudAlertType type,
                                  String message, AlertSeverity sev, AlertStatus st,
                                  User resolvedBy, Instant resolvedAt) {
        FraudAlert fa = new FraudAlert();
        fa.setLearner(l);
        fa.setLesson(les);
        fa.setAlertDate(date);
        fa.setType(type);
        fa.setMessage(message);
        fa.setSeverity(sev);
        fa.setStatus(st);
        fa.setResolvedBy(resolvedBy);
        fa.setResolvedAt(resolvedAt);
        fraudAlertRepository.save(fa);
    }

    private void createNotification(User recipient, Lesson lesson, NotificationType type, String msg) {
        Notification n = new Notification();
        n.setRecipientUser(recipient);
        n.setLesson(lesson);
        n.setNotificationType(type);
        n.setMessage(msg);
        n.setRead(false);
        notificationRepository.save(n);
    }

    private void createShareLink(Learner learner, Instant expiresAt, int views) {
        byte[] buf = new byte[24];
        SECURE_RANDOM.nextBytes(buf);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(buf);
        ProgressShareLink link = new ProgressShareLink();
        link.setLearner(learner);
        link.setToken(token);
        link.setActive(true);
        link.setExpiresAt(expiresAt);
        link.setViewCount(views);
        shareLinkRepository.save(link);
    }
}
