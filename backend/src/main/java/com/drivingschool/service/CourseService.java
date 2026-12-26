package com.drivingschool.service;

import com.drivingschool.dto.CourseResponse;
import com.drivingschool.dto.CreateCourseRequest;
import com.drivingschool.dto.UpdateCourseRequest;
import com.drivingschool.entity.Course;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.CourseMapper;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.util.TextNormalizer;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing configurable driving-school courses.
 */
@Service
public class CourseService {

    private final CourseRepository courseRepository;
    private final CourseMapper courseMapper;

    public CourseService(CourseRepository courseRepository, CourseMapper courseMapper) {
        this.courseRepository = courseRepository;
        this.courseMapper = courseMapper;
    }

    @Transactional(readOnly = true)
    public List<CourseResponse> getAllCourses() {
        return courseRepository.findAllByOrderByIdAsc()
                .stream()
                .map(courseMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CourseResponse> getActiveCourses() {
        return courseRepository.findByActiveTrueOrderByIdAsc()
                .stream()
                .map(courseMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public CourseResponse getCourseById(Long id) {
        return courseMapper.toResponse(requireCourse(id));
    }

    @Transactional
    public CourseResponse createCourse(CreateCourseRequest request) {
        String normalizedName = request.name().trim();
        if (courseRepository.existsByNameIgnoreCase(normalizedName)) {
            throw new DuplicateRecordException("A course with this name already exists.");
        }

        Course course = new Course();
        applyCourseFields(
                course,
                normalizedName,
                request.description(),
                request.vehicleType(),
                request.price(),
                request.totalLessons(),
                request.lessonDurationMinutes(),
                request.theoryClasses(),
                request.simulatorSessions(),
                request.licenceServiceIncluded()
        );
        course.setActive(true);

        return courseMapper.toResponse(courseRepository.save(course));
    }

    @Transactional
    public CourseResponse updateCourse(Long id, UpdateCourseRequest request) {
        Course course = requireCourse(id);
        String normalizedName = request.name().trim();

        if (!course.getName().equalsIgnoreCase(normalizedName)
                && courseRepository.existsByNameIgnoreCase(normalizedName)) {
            throw new DuplicateRecordException("A course with this name already exists.");
        }

        applyCourseFields(
                course,
                normalizedName,
                request.description(),
                request.vehicleType(),
                request.price(),
                request.totalLessons(),
                request.lessonDurationMinutes(),
                request.theoryClasses(),
                request.simulatorSessions(),
                request.licenceServiceIncluded()
        );

        return courseMapper.toResponse(courseRepository.save(course));
    }

    @Transactional
    public CourseResponse updateCourseStatus(Long id, boolean active) {
        Course course = requireCourse(id);
        course.setActive(active);
        return courseMapper.toResponse(courseRepository.save(course));
    }

    @Transactional(readOnly = true)
    public Course requireCourse(Long id) {
        return courseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found with id: " + id));
    }

    @Transactional(readOnly = true)
    public Course requireActiveCourse(Long id) {
        Course course = requireCourse(id);
        if (!course.isActive()) {
            throw new BusinessRuleException("Cannot enroll in an inactive course: " + course.getName());
        }
        return course;
    }

    private void applyCourseFields(
            Course course,
            String name,
            String description,
            String vehicleType,
            java.math.BigDecimal price,
            Integer totalLessons,
            Integer lessonDurationMinutes,
            Integer theoryClasses,
            Integer simulatorSessions,
            Boolean licenceServiceIncluded
    ) {
        course.setName(name);
        course.setDescription(TextNormalizer.trimToNull(description));
        course.setVehicleType(vehicleType.trim().toUpperCase());
        course.setPrice(price);
        course.setTotalLessons(totalLessons);
        course.setLessonDurationMinutes(lessonDurationMinutes);
        course.setTheoryClasses(theoryClasses != null ? theoryClasses : 0);
        course.setSimulatorSessions(simulatorSessions != null ? simulatorSessions : 0);
        course.setLicenceServiceIncluded(Boolean.TRUE.equals(licenceServiceIncluded));
    }
}
