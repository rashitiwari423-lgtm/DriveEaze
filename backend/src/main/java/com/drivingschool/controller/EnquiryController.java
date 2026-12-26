package com.drivingschool.controller;

import com.drivingschool.dto.ConvertEnquiryRequest;
import com.drivingschool.dto.CreateEnquiryRequest;
import com.drivingschool.dto.EnquiryConversionResponse;
import com.drivingschool.dto.EnquiryResponse;
import com.drivingschool.dto.UpdateEnquiryRequest;
import com.drivingschool.dto.UpdateEnquiryStatusRequest;
import com.drivingschool.entity.EnquiryStatus;
import com.drivingschool.service.EnquiryService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for managing driving-school enquiries and conversion to enrollment.
 */
@RestController
@RequestMapping("/api/enquiries")
@PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
public class EnquiryController {

    private final EnquiryService enquiryService;

    public EnquiryController(EnquiryService enquiryService) {
        this.enquiryService = enquiryService;
    }

    @PostMapping
    public ResponseEntity<EnquiryResponse> createEnquiry(
            @Valid @RequestBody CreateEnquiryRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(enquiryService.createEnquiry(request));
    }

    @GetMapping
    public ResponseEntity<List<EnquiryResponse>> getAllEnquiries(
            @RequestParam(required = false) EnquiryStatus status
    ) {
        return ResponseEntity.ok(enquiryService.getEnquiries(status));
    }

    @GetMapping("/{id}")
    public ResponseEntity<EnquiryResponse> getEnquiryById(@PathVariable Long id) {
        return ResponseEntity.ok(enquiryService.getEnquiryById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<EnquiryResponse> updateEnquiry(
            @PathVariable Long id,
            @Valid @RequestBody UpdateEnquiryRequest request
    ) {
        return ResponseEntity.ok(enquiryService.updateEnquiry(id, request));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<EnquiryResponse> updateEnquiryStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateEnquiryStatusRequest request
    ) {
        return ResponseEntity.ok(enquiryService.updateStatus(id, request.status()));
    }

    @PostMapping("/{id}/convert")
    public ResponseEntity<EnquiryConversionResponse> convertEnquiry(
            @PathVariable Long id,
            @Valid @RequestBody ConvertEnquiryRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(enquiryService.convertEnquiry(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteEnquiry(@PathVariable Long id) {
        enquiryService.deleteEnquiry(id);
        return ResponseEntity.noContent().build();
    }
}
