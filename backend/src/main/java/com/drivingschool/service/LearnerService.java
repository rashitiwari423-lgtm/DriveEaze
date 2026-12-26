package com.drivingschool.service;

import com.drivingschool.dto.ConvertEnquiryRequest;
import com.drivingschool.dto.CreateLearnerRequest;
import com.drivingschool.dto.LearnerResponse;
import com.drivingschool.dto.UpdateLearnerRequest;
import com.drivingschool.entity.Enquiry;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.LearnerMapper;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.util.TextNormalizer;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing learner profiles, duplicate safeguards, search, and User linkage.
 */
@Service
public class LearnerService {

    private final LearnerRepository learnerRepository;
    private final UserRepository userRepository;
    private final LearnerMapper learnerMapper;

    public LearnerService(
            LearnerRepository learnerRepository,
            UserRepository userRepository,
            LearnerMapper learnerMapper
    ) {
        this.learnerRepository = learnerRepository;
        this.userRepository = userRepository;
        this.learnerMapper = learnerMapper;
    }

    @Transactional
    public LearnerResponse createLearner(CreateLearnerRequest request) {
        String fullName = request.fullName().trim();
        String phone = request.phone().trim();
        String email = TextNormalizer.normalizeEmail(request.email());

        validateUniqueness(null, fullName, email, phone, request.userId());

        Learner learner = new Learner();
        learner.setFullName(fullName);
        learner.setEmail(email);
        learner.setPhone(phone);
        learner.setDateOfBirth(request.dateOfBirth());
        learner.setAddress(TextNormalizer.trimToNull(request.address()));
        learner.setEmergencyContact(TextNormalizer.trimToNull(request.emergencyContact()));
        learner.setVehiclePreference(TextNormalizer.trimUpperToNull(request.vehiclePreference()));
        learner.setPickupLocation(TextNormalizer.trimToNull(request.pickupLocation()));
        learner.setExistingLicence(TextNormalizer.trimToNull(request.existingLicence()));
        learner.setActive(true);

        if (request.userId() != null) {
            learner.setUser(requireLearnerUser(request.userId()));
        }

        return learnerMapper.toResponse(learnerRepository.save(learner));
    }

    @Transactional(readOnly = true)
    public List<LearnerResponse> getLearners(String search, Boolean activeOnly) {
        List<Learner> results;
        if (search != null && !search.isBlank()) {
            results = learnerRepository.searchLearners(search.trim(), activeOnly);
        } else if (Boolean.TRUE.equals(activeOnly)) {
            results = learnerRepository.findByActiveTrueOrderByCreatedAtDesc();
        } else {
            results = learnerRepository.findAll()
                    .stream()
                    .filter(l -> activeOnly == null || l.isActive() == activeOnly)
                    .toList();
        }
        return results.stream().map(learnerMapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public LearnerResponse getLearnerById(Long id, CustomUserDetails actor) {
        Learner learner = requireLearner(id);
        enforceLearnerReadAccess(learner, actor);
        return learnerMapper.toResponse(learner);
    }

    @Transactional(readOnly = true)
    public LearnerResponse getOwnLearnerProfile(CustomUserDetails actor) {
        Learner learner = findLearnerForActor(actor)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No learner profile is linked to your account."
                ));
        return learnerMapper.toResponse(learner);
    }

    @Transactional
    public LearnerResponse updateLearner(Long id, UpdateLearnerRequest request) {
        Learner learner = requireLearner(id);
        String fullName = request.fullName().trim();
        String phone = request.phone().trim();
        String email = TextNormalizer.normalizeEmail(request.email());

        validateUniqueness(learner, fullName, email, phone, request.userId());

        learner.setFullName(fullName);
        learner.setEmail(email);
        learner.setPhone(phone);
        learner.setDateOfBirth(request.dateOfBirth());
        learner.setAddress(TextNormalizer.trimToNull(request.address()));
        learner.setEmergencyContact(TextNormalizer.trimToNull(request.emergencyContact()));
        learner.setVehiclePreference(TextNormalizer.trimUpperToNull(request.vehiclePreference()));
        learner.setPickupLocation(TextNormalizer.trimToNull(request.pickupLocation()));
        learner.setExistingLicence(TextNormalizer.trimToNull(request.existingLicence()));

        if (request.userId() != null) {
            learner.setUser(requireLearnerUser(request.userId()));
        } else {
            learner.setUser(null);
        }

        return learnerMapper.toResponse(learnerRepository.save(learner));
    }

    @Transactional
    public LearnerResponse updateLearnerStatus(Long id, boolean active) {
        Learner learner = requireLearner(id);
        learner.setActive(active);
        return learnerMapper.toResponse(learnerRepository.save(learner));
    }

    @Transactional
    public Learner resolveOrCreateFromEnquiry(Enquiry enquiry, ConvertEnquiryRequest request) {
        if (request.existingLearnerId() != null) {
            return requireLearner(request.existingLearnerId());
        }

        if (enquiry.getConvertedLearner() != null) {
            return enquiry.getConvertedLearner();
        }

        String normalizedEmail = TextNormalizer.normalizeEmail(enquiry.getEmail());
        if (normalizedEmail != null) {
            Optional<Learner> byEmail = learnerRepository.findByEmailIgnoreCase(normalizedEmail);
            if (byEmail.isPresent()) {
                return byEmail.get();
            }
        }

        Optional<Learner> byNameAndPhone = learnerRepository.findByFullNameIgnoreCaseAndPhone(
                enquiry.getName().trim(),
                enquiry.getPhone().trim()
        );
        if (byNameAndPhone.isPresent()) {
            return byNameAndPhone.get();
        }

        Learner learner = new Learner();
        learner.setFullName(enquiry.getName().trim());
        learner.setEmail(normalizedEmail);
        learner.setPhone(enquiry.getPhone().trim());
        learner.setDateOfBirth(request.dateOfBirth());
        learner.setAddress(TextNormalizer.trimToNull(request.address()));
        learner.setEmergencyContact(TextNormalizer.trimToNull(request.emergencyContact()));
        learner.setVehiclePreference(TextNormalizer.trimUpperToNull(enquiry.getVehicleType()));
        learner.setPickupLocation(TextNormalizer.trimToNull(request.pickupLocation()));
        learner.setExistingLicence(TextNormalizer.trimToNull(request.existingLicence()));
        learner.setActive(true);

        if (request.userId() != null) {
            if (learnerRepository.existsByUserId(request.userId())) {
                throw new DuplicateRecordException("Selected user account is already linked to another learner.");
            }
            learner.setUser(requireLearnerUser(request.userId()));
        }

        return learnerRepository.save(learner);
    }

    @Transactional(readOnly = true)
    public Learner requireLearner(Long id) {
        return learnerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found with id: " + id));
    }

    @Transactional(readOnly = true)
    public Learner requireActiveLearner(Long id) {
        Learner learner = requireLearner(id);
        if (!learner.isActive()) {
            throw new BusinessRuleException("Cannot create enrollment for an inactive learner: " + learner.getFullName());
        }
        return learner;
    }

    public void enforceLearnerReadAccess(Learner learner, CustomUserDetails actor) {
        if (actor.getRole() == Role.OWNER || actor.getRole() == Role.STAFF) {
            return;
        }
        if (actor.getRole() == Role.LEARNER) {
            boolean ownsByUserId = learner.getUser() != null && learner.getUser().getId().equals(actor.getId());
            boolean ownsByEmail = learner.getEmail() != null
                    && learner.getEmail().equalsIgnoreCase(actor.getEmail());
            if (ownsByUserId || ownsByEmail) {
                return;
            }
        }
        throw new ForbiddenOperationException("You do not have permission to access this learner record.");
    }

    @Transactional(readOnly = true)
    public Optional<Learner> findLearnerForActor(CustomUserDetails actor) {
        Optional<Learner> byUserId = learnerRepository.findByUserId(actor.getId());
        if (byUserId.isPresent()) {
            return byUserId;
        }
        return learnerRepository.findByEmailIgnoreCase(actor.getEmail());
    }

    private void validateUniqueness(
            Learner existing,
            String fullName,
            String email,
            String phone,
            Long userId
    ) {
        if (email != null) {
            Optional<Learner> sameEmail = learnerRepository.findByEmailIgnoreCase(email);
            if (sameEmail.isPresent() && (existing == null || !sameEmail.get().getId().equals(existing.getId()))) {
                throw new DuplicateRecordException("A learner with this email already exists.");
            }
        }

        // Prevent exact duplicate learner entries while still permitting family members sharing a phone number
        Optional<Learner> sameNameAndPhone = learnerRepository.findByFullNameIgnoreCaseAndPhone(fullName, phone);
        if (sameNameAndPhone.isPresent()
                && (existing == null || !sameNameAndPhone.get().getId().equals(existing.getId()))) {
            throw new DuplicateRecordException("A learner with the same name and phone already exists.");
        }

        if (userId != null) {
            Optional<Learner> sameUser = learnerRepository.findByUserId(userId);
            if (sameUser.isPresent() && (existing == null || !sameUser.get().getId().equals(existing.getId()))) {
                throw new DuplicateRecordException("Selected user account is already linked to another learner.");
            }
        }
    }

    private User requireLearnerUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found with id: " + userId));
        if (user.getRole() != Role.LEARNER) {
            throw new BusinessRuleException("Only users with LEARNER role can be linked to a learner profile.");
        }
        return user;
    }
}
