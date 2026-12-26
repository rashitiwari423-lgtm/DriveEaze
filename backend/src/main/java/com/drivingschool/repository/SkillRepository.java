package com.drivingschool.repository;

import com.drivingschool.entity.Skill;
import com.drivingschool.entity.SkillVehicleType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for reusable driving skill definitions.
 */
public interface SkillRepository extends JpaRepository<Skill, Long> {

    List<Skill> findByActiveTrueOrderByIdAsc();

    List<Skill> findByVehicleTypeAndActiveTrueOrderByIdAsc(SkillVehicleType vehicleType);

    Optional<Skill> findByNameIgnoreCaseAndVehicleType(String name, SkillVehicleType vehicleType);
}
