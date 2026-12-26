package com.drivingschool.service;

import com.drivingschool.dto.CreateInstructorRequest;
import com.drivingschool.dto.InstructorResponse;
import com.drivingschool.dto.UpdateInstructorRequest;
import com.drivingschool.entity.Instructor;
import com.drivingschool.entity.InstructorStatus;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.InstructorMapper;
import com.drivingschool.repository.InstructorRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.util.TextNormalizer;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing instructor profiles, capabilities, and active/inactive state.
 */
@Service
public class InstructorService {

    private final InstructorRepository instructorRepository;
    private final UserRepository userRepository;
    private final InstructorMapper instructorMapper;

    public InstructorService(
            InstructorRepository instructorRepository,
            UserRepository userRepository,
            InstructorMapper instructorMapper
    ) {
        this.instructorRepository = instructorRepository;
        this.userRepository = userRepository;
        this.instructorMapper = instructorMapper;
    }

    @Transactional
    public InstructorResponse createInstructor(CreateInstructorRequest request) {
        String employeeCode = request.employeeCode().trim().toUpperCase();
        if (instructorRepository.existsByEmployeeCodeIgnoreCase(employeeCode)) {
            throw new DuplicateRecordException("An instructor with this employee code already exists.");
        }

        User linkedUser = null;
        if (request.userId() != null) {
            if (instructorRepository.existsByUserId(request.userId())) {
                throw new DuplicateRecordException("Selected user account is already linked to another instructor.");
            }
            linkedUser = requireInstructorUser(request.userId());
        }

        Instructor instructor = new Instructor();
        instructor.setUser(linkedUser);
        instructor.setEmployeeCode(employeeCode);
        instructor.setFullName(request.fullName().trim());
        instructor.setPhone(request.phone().trim());
        instructor.setExperienceYears(request.experienceYears() != null ? request.experienceYears() : 0);
        instructor.setPreferredShift(TextNormalizer.trimUpperToNull(request.preferredShift()));
        instructor.setSkills(request.skills());
        instructor.setStatus(InstructorStatus.ACTIVE);
        instructor.setActive(true);

        return instructorMapper.toResponse(instructorRepository.save(instructor));
    }

    @Transactional(readOnly = true)
    public List<InstructorResponse> getAllInstructors() {
        return instructorRepository.findAllByOrderByIdAsc()
                .stream()
                .map(instructorMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public InstructorResponse getInstructorById(Long id, CustomUserDetails actor) {
        Instructor instructor = requireInstructor(id);
        enforceInstructorReadAccess(instructor, actor);
        return instructorMapper.toResponse(instructor);
    }

    @Transactional
    public InstructorResponse updateInstructor(Long id, UpdateInstructorRequest request) {
        Instructor instructor = requireInstructor(id);
        String employeeCode = request.employeeCode().trim().toUpperCase();

        if (!instructor.getEmployeeCode().equalsIgnoreCase(employeeCode)
                && instructorRepository.existsByEmployeeCodeIgnoreCase(employeeCode)) {
            throw new DuplicateRecordException("An instructor with this employee code already exists.");
        }

        if (request.userId() != null) {
            instructorRepository.findByUserId(request.userId()).ifPresent(other -> {
                if (!other.getId().equals(instructor.getId())) {
                    throw new DuplicateRecordException(
                            "Selected user account is already linked to another instructor."
                    );
                }
            });
            instructor.setUser(requireInstructorUser(request.userId()));
        } else {
            instructor.setUser(null);
        }

        instructor.setEmployeeCode(employeeCode);
        instructor.setFullName(request.fullName().trim());
        instructor.setPhone(request.phone().trim());
        instructor.setExperienceYears(request.experienceYears() != null ? request.experienceYears() : 0);
        instructor.setPreferredShift(TextNormalizer.trimUpperToNull(request.preferredShift()));
        instructor.setSkills(request.skills());

        return instructorMapper.toResponse(instructorRepository.save(instructor));
    }

    @Transactional
    public InstructorResponse updateInstructorStatus(Long id, InstructorStatus status) {
        Instructor instructor = requireInstructor(id);
        instructor.setStatus(status);
        instructor.setActive(status == InstructorStatus.ACTIVE);
        return instructorMapper.toResponse(instructorRepository.save(instructor));
    }

    @Transactional(readOnly = true)
    public Instructor requireInstructor(Long id) {
        return instructorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Instructor not found with id: " + id));
    }

    public void enforceInstructorReadAccess(Instructor instructor, CustomUserDetails actor) {
        if (actor.getRole() == Role.OWNER || actor.getRole() == Role.STAFF) {
            return;
        }
        if (actor.getRole() == Role.INSTRUCTOR
                && instructor.getUser() != null
                && instructor.getUser().getId().equals(actor.getId())) {
            return;
        }
        throw new ForbiddenOperationException("You do not have permission to access this instructor record.");
    }

    private User requireInstructorUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found with id: " + userId));
        if (user.getRole() != Role.INSTRUCTOR) {
            throw new BusinessRuleException("Only users with INSTRUCTOR role can be linked to an instructor.");
        }
        if (!user.isActive()) {
            throw new BusinessRuleException("Only ACTIVE user accounts can be linked to an instructor profile.");
        }
        return user;
    }
}
