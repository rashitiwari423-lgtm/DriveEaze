package com.drivingschool.service;

import com.drivingschool.dto.CreatePracticeTestRequest;
import com.drivingschool.dto.PracticeTestResponse;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.PracticeTest;
import com.drivingschool.entity.Role;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.ProgressMapper;
import com.drivingschool.repository.PracticeTestRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.security.LearnerAccessPolicy;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing learner practice test results with server-computed percentage and pass threshold.
 */
@Service
public class PracticeTestService {

    private final PracticeTestRepository practiceTestRepository;
    private final LearnerService learnerService;
    private final LearnerAccessPolicy learnerAccessPolicy;
    private final ProgressMapper progressMapper;
    private final BigDecimal passingPercentage;

    public PracticeTestService(
            PracticeTestRepository practiceTestRepository,
            LearnerService learnerService,
            LearnerAccessPolicy learnerAccessPolicy,
            ProgressMapper progressMapper,
            @Value("${app.practice-test.passing-percentage:60.0}") double passingPercentage
    ) {
        this.practiceTestRepository = practiceTestRepository;
        this.learnerService = learnerService;
        this.learnerAccessPolicy = learnerAccessPolicy;
        this.progressMapper = progressMapper;
        this.passingPercentage = BigDecimal.valueOf(passingPercentage);
    }

    @Transactional
    public PracticeTestResponse recordPracticeTest(
            Long learnerId,
            CreatePracticeTestRequest request,
            CustomUserDetails actor
    ) {
        Learner learner = learnerService.requireLearner(learnerId);

        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(learner, actor);
        } else if (actor.getRole() != Role.OWNER && actor.getRole() != Role.STAFF) {
            throw new ForbiddenOperationException("Instructors cannot submit practice test attempts for learners.");
        }

        int totalQuestions = request.totalQuestions();
        int correctAnswers = request.correctAnswers();
        if (correctAnswers > totalQuestions) {
            throw new BusinessRuleException("Correct answers cannot exceed total questions.");
        }

        BigDecimal score = BigDecimal.valueOf(correctAnswers)
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(totalQuestions), 2, RoundingMode.HALF_UP);
        boolean passed = score.compareTo(passingPercentage) >= 0;

        PracticeTest test = new PracticeTest();
        test.setLearner(learner);
        test.setTestType(request.testType());
        test.setTotalQuestions(totalQuestions);
        test.setCorrectAnswers(correctAnswers);
        test.setScore(score);
        test.setPassed(passed);

        return progressMapper.toPracticeTestResponse(practiceTestRepository.save(test));
    }

    @Transactional(readOnly = true)
    public List<PracticeTestResponse> getPracticeTestsForLearner(
            Long learnerId,
            CustomUserDetails actor
    ) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceReadAccess(learner, actor);
        return practiceTestRepository.findByLearnerIdOrderByAttemptedAtDesc(learnerId)
                .stream()
                .map(progressMapper::toPracticeTestResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PracticeTestResponse getPracticeTestById(Long id, CustomUserDetails actor) {
        PracticeTest test = practiceTestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Practice test not found with id: " + id));
        learnerAccessPolicy.enforceReadAccess(test.getLearner(), actor);
        return progressMapper.toPracticeTestResponse(test);
    }
}
