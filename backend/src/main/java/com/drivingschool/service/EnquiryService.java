package com.drivingschool.service;

import com.drivingschool.dto.ConvertEnquiryRequest;
import com.drivingschool.dto.CreateEnquiryRequest;
import com.drivingschool.dto.EnquiryConversionResponse;
import com.drivingschool.dto.EnquiryResponse;
import com.drivingschool.dto.UpdateEnquiryRequest;
import com.drivingschool.entity.Course;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.Enquiry;
import com.drivingschool.entity.EnquirySource;
import com.drivingschool.entity.EnquiryStatus;
import com.drivingschool.entity.Learner;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.EnrollmentMapper;
import com.drivingschool.mapper.EnquiryMapper;
import com.drivingschool.mapper.LearnerMapper;
import com.drivingschool.repository.EnquiryRepository;
import com.drivingschool.util.TextNormalizer;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing prospective learner enquiries, status lifecycle, and atomic enrollment conversion.
 */
@Service
public class EnquiryService {

    private static final Set<EnquiryStatus> CLOSED_STATUSES =
            EnumSet.of(EnquiryStatus.ENROLLED, EnquiryStatus.LOST);

    private final EnquiryRepository enquiryRepository;
    private final LearnerService learnerService;
    private final CourseService courseService;
    private final EnrollmentService enrollmentService;
    private final EnquiryMapper enquiryMapper;
    private final LearnerMapper learnerMapper;
    private final EnrollmentMapper enrollmentMapper;

    public EnquiryService(
            EnquiryRepository enquiryRepository,
            LearnerService learnerService,
            CourseService courseService,
            EnrollmentService enrollmentService,
            EnquiryMapper enquiryMapper,
            LearnerMapper learnerMapper,
            EnrollmentMapper enrollmentMapper
    ) {
        this.enquiryRepository = enquiryRepository;
        this.learnerService = learnerService;
        this.courseService = courseService;
        this.enrollmentService = enrollmentService;
        this.enquiryMapper = enquiryMapper;
        this.learnerMapper = learnerMapper;
        this.enrollmentMapper = enrollmentMapper;
    }

    @Transactional
    public EnquiryResponse createEnquiry(CreateEnquiryRequest request) {
        String phone = request.phone().trim();
        String courseInterested = request.courseInterested().trim();

        if (enquiryRepository.existsByPhoneAndCourseInterestedIgnoreCaseAndStatusNotIn(
                phone,
                courseInterested,
                CLOSED_STATUSES
        )) {
            throw new DuplicateRecordException(
                    "An open enquiry already exists for this phone number and course."
            );
        }

        Enquiry enquiry = new Enquiry();
        enquiry.setName(request.name().trim());
        enquiry.setEmail(TextNormalizer.normalizeEmail(request.email()));
        enquiry.setPhone(phone);
        enquiry.setCourseInterested(courseInterested);
        enquiry.setVehicleType(TextNormalizer.trimUpperToNull(request.vehicleType()));
        enquiry.setPreferredTime(TextNormalizer.trimToNull(request.preferredTime()));
        enquiry.setPickupRequired(Boolean.TRUE.equals(request.pickupRequired()));
        enquiry.setSource(request.source() != null ? request.source() : EnquirySource.OTHER);
        enquiry.setStatus(EnquiryStatus.NEW);
        enquiry.setNotes(TextNormalizer.trimToNull(request.notes()));
        enquiry.setFollowUpDate(request.followUpDate());

        return enquiryMapper.toResponse(enquiryRepository.save(enquiry));
    }

    @Transactional(readOnly = true)
    public List<EnquiryResponse> getEnquiries(EnquiryStatus status) {
        List<Enquiry> list = status != null
                ? enquiryRepository.findByStatusOrderByCreatedAtDesc(status)
                : enquiryRepository.findAllByOrderByCreatedAtDesc();
        return list.stream().map(enquiryMapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public EnquiryResponse getEnquiryById(Long id) {
        return enquiryMapper.toResponse(requireEnquiry(id));
    }

    @Transactional
    public EnquiryResponse updateEnquiry(Long id, UpdateEnquiryRequest request) {
        Enquiry enquiry = requireEnquiry(id);
        enquiry.setName(request.name().trim());
        enquiry.setEmail(TextNormalizer.normalizeEmail(request.email()));
        enquiry.setPhone(request.phone().trim());
        enquiry.setCourseInterested(request.courseInterested().trim());
        enquiry.setVehicleType(TextNormalizer.trimUpperToNull(request.vehicleType()));
        enquiry.setPreferredTime(TextNormalizer.trimToNull(request.preferredTime()));
        if (request.pickupRequired() != null) {
            enquiry.setPickupRequired(request.pickupRequired());
        }
        if (request.source() != null) {
            enquiry.setSource(request.source());
        }
        enquiry.setNotes(TextNormalizer.trimToNull(request.notes()));
        enquiry.setFollowUpDate(request.followUpDate());

        return enquiryMapper.toResponse(enquiryRepository.save(enquiry));
    }

    @Transactional
    public EnquiryResponse updateStatus(Long id, EnquiryStatus targetStatus) {
        Enquiry enquiry = requireEnquiry(id);
        EnquiryStatus currentStatus = enquiry.getStatus();

        if (currentStatus == targetStatus) {
            return enquiryMapper.toResponse(enquiry);
        }

        if (currentStatus == EnquiryStatus.ENROLLED) {
            throw new BusinessRuleException("Enrolled enquiries cannot change back to " + targetStatus);
        }

        if (targetStatus == EnquiryStatus.ENROLLED) {
            throw new BusinessRuleException(
                    "Use POST /api/enquiries/" + id + "/convert to convert an enquiry to ENROLLED."
            );
        }

        if (currentStatus == EnquiryStatus.LOST
                && targetStatus != EnquiryStatus.NEW
                && targetStatus != EnquiryStatus.CONTACTED) {
            throw new BusinessRuleException(
                    "A LOST enquiry can only be reopened to NEW or CONTACTED."
            );
        }

        enquiry.setStatus(targetStatus);
        return enquiryMapper.toResponse(enquiryRepository.save(enquiry));
    }

    @Transactional
    public void deleteEnquiry(Long id) {
        Enquiry enquiry = requireEnquiry(id);
        if (enquiry.getStatus() == EnquiryStatus.ENROLLED) {
            throw new BusinessRuleException("Cannot delete an enquiry that has already been enrolled.");
        }
        enquiryRepository.delete(enquiry);
    }

    @Transactional
    public EnquiryConversionResponse convertEnquiry(Long id, ConvertEnquiryRequest request) {
        Enquiry enquiry = requireEnquiry(id);

        if (enquiry.getStatus() == EnquiryStatus.ENROLLED) {
            throw new BusinessRuleException("This enquiry has already been converted to ENROLLED.");
        }
        if (enquiry.getStatus() == EnquiryStatus.LOST) {
            throw new BusinessRuleException("Cannot convert a LOST enquiry. Reopen it first.");
        }

        Course course = courseService.requireActiveCourse(request.courseId());
        Learner learner = learnerService.resolveOrCreateFromEnquiry(enquiry, request);

        Enrollment enrollment = enrollmentService.createEnrollmentEntity(
                learner,
                course,
                enquiry,
                null,
                request.startDate(),
                request.expectedEndDate(),
                request.agreedFee()
        );

        enquiry.setConvertedLearner(learner);
        enquiry.setStatus(EnquiryStatus.ENROLLED);
        Enquiry savedEnquiry = enquiryRepository.save(enquiry);

        return new EnquiryConversionResponse(
                enquiryMapper.toResponse(savedEnquiry),
                learnerMapper.toResponse(learner),
                enrollmentMapper.toResponse(enrollment)
        );
    }

    private Enquiry requireEnquiry(Long id) {
        return enquiryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found with id: " + id));
    }
}
