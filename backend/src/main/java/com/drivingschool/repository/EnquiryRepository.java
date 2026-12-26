package com.drivingschool.repository;

import com.drivingschool.entity.Enquiry;
import com.drivingschool.entity.EnquiryStatus;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for driving-school enquiries.
 */
public interface EnquiryRepository extends JpaRepository<Enquiry, Long> {

    List<Enquiry> findByStatusOrderByCreatedAtDesc(EnquiryStatus status);

    List<Enquiry> findAllByOrderByCreatedAtDesc();

    List<Enquiry> findByPhone(String phone);

    boolean existsByPhoneAndCourseInterestedIgnoreCaseAndStatusNotIn(
            String phone,
            String courseInterested,
            Collection<EnquiryStatus> closedStatuses
    );
}
