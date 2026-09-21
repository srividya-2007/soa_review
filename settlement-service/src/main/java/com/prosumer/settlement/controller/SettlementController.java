package com.prosumer.settlement.controller;

import com.prosumer.settlement.dto.SettlementRequest;
import com.prosumer.settlement.dto.SettlementSummaryResponse;
import com.prosumer.settlement.entity.LedgerEntry;
import com.prosumer.settlement.entity.Settlement;
import com.prosumer.settlement.repository.LedgerEntryRepository;
import com.prosumer.settlement.service.LedgerService;
import com.prosumer.settlement.service.SettlementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/settlement")
@Tag(name = "Settlement", description = "Settlement processing and tamper-evident ledger")
public class SettlementController {

    private final SettlementService settlementService;
    private final LedgerService ledgerService;
    private final LedgerEntryRepository ledgerRepo;

    public SettlementController(SettlementService settlementService,
                                 LedgerService ledgerService,
                                 LedgerEntryRepository ledgerRepo) {
        this.settlementService = settlementService;
        this.ledgerService = ledgerService;
        this.ledgerRepo = ledgerRepo;
    }

    // ── Settlements ───────────────────────────────────────────────────────────

    @PostMapping("/settlements")
    @Operation(summary = "[Internal] Create or retrieve a settlement (idempotent)")
    public ResponseEntity<Settlement> createSettlement(@Valid @RequestBody SettlementRequest req) {
        Settlement s = settlementService.processSettlement(req);
        // Return 200 if already existed, 201 if newly created
        HttpStatus status = s.getStatus() == Settlement.Status.INITIATED
                ? HttpStatus.OK : HttpStatus.CREATED;
        return ResponseEntity.status(HttpStatus.CREATED).body(s);
    }

    @GetMapping("/settlements")
    @Operation(summary = "List settlements for the authenticated user (buyer or seller)")
    public ResponseEntity<Page<Settlement>> getSettlements(
            @RequestHeader("X-User-Id") String userId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(settlementService.getByUserId(
                UUID.fromString(userId), PageRequest.of(page, size)));
    }

    @GetMapping("/settlements/{id}")
    @Operation(summary = "Get a single settlement by ID")
    public ResponseEntity<Settlement> getSettlement(@PathVariable UUID id) {
        return ResponseEntity.ok(settlementService.getById(id));
    }

    @GetMapping("/settlements/summary")
    @Operation(summary = "Get settlement summary for dashboard cards")
    public ResponseEntity<SettlementSummaryResponse> getSummary(
            @RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(settlementService.getSummary(UUID.fromString(userId)));
    }

    // ── Ledger ────────────────────────────────────────────────────────────────

    @GetMapping("/ledger")
    @Operation(summary = "List ledger entries (paginated, newest first)")
    public ResponseEntity<Page<LedgerEntry>> getLedger(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ledgerRepo.findAllByOrderBySequenceNumberDesc(PageRequest.of(page, size)));
    }

    @GetMapping("/verify")
    @Operation(summary = "Verify the full hash-chain integrity of the ledger")
    public ResponseEntity<LedgerService.VerifyResult> verify() {
        return ResponseEntity.ok(ledgerService.verifyChain());
    }
}
