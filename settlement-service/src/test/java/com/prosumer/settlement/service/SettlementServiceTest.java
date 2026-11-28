package com.prosumer.settlement.service;

import com.prosumer.settlement.dto.SettlementRequest;
import com.prosumer.settlement.entity.LedgerEntry;
import com.prosumer.settlement.entity.Settlement;
import com.prosumer.settlement.repository.LedgerEntryRepository;
import com.prosumer.settlement.repository.SettlementRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SettlementServiceTest {

    @Mock
    private SettlementRepository settlementRepo;

    @Mock
    private LedgerEntryRepository ledgerRepo;

    @Mock
    private LedgerService ledgerService;

    @InjectMocks
    private SettlementService settlementService;

    private UUID txId;
    private UUID buyerId;
    private UUID sellerId;
    private SettlementRequest sampleRequest;

    @BeforeEach
    void setUp() {
        txId = UUID.randomUUID();
        buyerId = UUID.randomUUID();
        sellerId = UUID.randomUUID();

        sampleRequest = new SettlementRequest(
                txId, buyerId, sellerId,
                new BigDecimal("15.5000"), new BigDecimal("4.2000"), new BigDecimal("65.1000"));
    }

    @Test
    @DisplayName("processSettlement: creates new settlement and appends to ledger")
    void processSettlement_NewSettlement_Success() {
        when(settlementRepo.findByTransactionId(txId)).thenReturn(Optional.empty());
        when(settlementRepo.save(any(Settlement.class))).thenAnswer(invocation -> {
            Settlement s = invocation.getArgument(0);
            return s;
        });
        when(ledgerService.appendEntry(any(Settlement.class))).thenReturn(new LedgerEntry());

        Settlement result = settlementService.processSettlement(sampleRequest);

        assertThat(result).isNotNull();
        assertThat(result.getTransactionId()).isEqualTo(txId);
        assertThat(result.getStatus()).isEqualTo(Settlement.Status.COMPLETED);
        verify(settlementRepo, times(2)).save(any(Settlement.class));
        verify(ledgerService).appendEntry(any(Settlement.class));
    }

    @Test
    @DisplayName("processSettlement: is idempotent — returns existing settlement without duplicate ledger append")
    void processSettlement_Idempotent_ReturnsExisting() {
        Settlement existing = new Settlement();
        existing.setTransactionId(txId);
        existing.setStatus(Settlement.Status.COMPLETED);

        when(settlementRepo.findByTransactionId(txId)).thenReturn(Optional.of(existing));

        Settlement result = settlementService.processSettlement(sampleRequest);

        assertThat(result).isNotNull();
        assertThat(result.getTransactionId()).isEqualTo(txId);
        verify(settlementRepo, never()).save(any(Settlement.class));
        verify(ledgerService, never()).appendEntry(any(Settlement.class));
    }
}
