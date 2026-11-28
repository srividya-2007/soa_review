package com.prosumer.settlement.service;

import com.prosumer.settlement.entity.LedgerEntry;
import com.prosumer.settlement.entity.Settlement;
import com.prosumer.settlement.repository.LedgerEntryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class LedgerServiceTest {

    @Mock
    private LedgerEntryRepository ledgerRepo;

    @InjectMocks
    private LedgerService ledgerService;

    private Settlement settlement;

    @BeforeEach
    void setUp() {
        settlement = new Settlement();
        settlement.setTransactionId(UUID.randomUUID());
        settlement.setBuyerId(UUID.randomUUID());
        settlement.setSellerId(UUID.randomUUID());
        settlement.setEnergyKwh(new BigDecimal("10.0000"));
        settlement.setPricePerKwh(new BigDecimal("5.0000"));
        settlement.setTotalAmount(new BigDecimal("50.0000"));
    }

    @Test
    @DisplayName("appendEntry: creates genesis entry with 64-zero previousHash when ledger is empty")
    void appendEntry_Genesis_Success() {
        when(ledgerRepo.findTopByOrderBySequenceNumberDesc()).thenReturn(Optional.empty());
        when(ledgerRepo.save(any(LedgerEntry.class))).thenAnswer(invocation -> invocation.getArgument(0));

        LedgerEntry entry = ledgerService.appendEntry(settlement);

        assertThat(entry).isNotNull();
        assertThat(entry.getPreviousHash()).isEqualTo(LedgerService.GENESIS_HASH);
        assertThat(entry.getSequenceNumber()).isEqualTo(1L);
        assertThat(entry.getTransactionHash()).hasSize(64);
        verify(ledgerRepo).save(any(LedgerEntry.class));
    }

    @Test
    @DisplayName("appendEntry: links previousHash and increments sequence number")
    void appendEntry_ChainedEntry_Success() {
        LedgerEntry prevEntry = new LedgerEntry();
        prevEntry.setSequenceNumber(1L);
        prevEntry.setTransactionHash("abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234");

        when(ledgerRepo.findTopByOrderBySequenceNumberDesc()).thenReturn(Optional.of(prevEntry));
        when(ledgerRepo.save(any(LedgerEntry.class))).thenAnswer(invocation -> invocation.getArgument(0));

        LedgerEntry newEntry = ledgerService.appendEntry(settlement);

        assertThat(newEntry).isNotNull();
        assertThat(newEntry.getPreviousHash()).isEqualTo(prevEntry.getTransactionHash());
        assertThat(newEntry.getSequenceNumber()).isEqualTo(2L);
    }

    @Test
    @DisplayName("computeHash: produces reproducible deterministic SHA-256 hash")
    void computeHash_IsDeterministic() {
        UUID tx = UUID.randomUUID();
        UUID buyer = UUID.randomUUID();
        UUID seller = UUID.randomUUID();
        BigDecimal kwh = new BigDecimal("25.0000");
        BigDecimal total = new BigDecimal("100.0000");
        String prevHash = LedgerService.GENESIS_HASH;

        String hash1 = ledgerService.computeHash(tx, buyer, seller, kwh, total, prevHash);
        String hash2 = ledgerService.computeHash(tx, buyer, seller, kwh, total, prevHash);

        assertThat(hash1).isEqualTo(hash2);
        assertThat(hash1).hasSize(64);
    }

    @Test
    @DisplayName("verifyChain: returns VALID when chain hashes link correctly")
    void verifyChain_ValidChain() {
        LedgerEntry entry1 = new LedgerEntry();
        entry1.setSequenceNumber(1L);
        entry1.setPreviousHash(LedgerService.GENESIS_HASH);
        entry1.setTransactionHash("hash111111111111111111111111111111111111111111111111111111111111");

        LedgerEntry entry2 = new LedgerEntry();
        entry2.setSequenceNumber(2L);
        entry2.setPreviousHash(entry1.getTransactionHash());
        entry2.setTransactionHash("hash222222222222222222222222222222222222222222222222222222222222");

        when(ledgerRepo.findAllByOrderBySequenceNumberAsc()).thenReturn(List.of(entry1, entry2));

        LedgerService.VerifyResult result = ledgerService.verifyChain();

        assertThat(result.status()).isEqualTo("VALID");
        assertThat(result.checkedCount()).isEqualTo(2);
        assertThat(result.firstInvalidSettlementId()).isNull();
    }

    @Test
    @DisplayName("verifyChain: returns INVALID when previousHash is tampered")
    void verifyChain_DetectsTamperedChain() {
        LedgerEntry entry1 = new LedgerEntry();
        entry1.setSequenceNumber(1L);
        entry1.setPreviousHash(LedgerService.GENESIS_HASH);
        entry1.setTransactionHash("hash111111111111111111111111111111111111111111111111111111111111");

        LedgerEntry entry2 = new LedgerEntry();
        entry2.setSequenceNumber(2L);
        entry2.setPreviousHash("tampered_hash_that_does_not_match_hash1");
        entry2.setTransactionHash("hash222222222222222222222222222222222222222222222222222222222222");

        when(ledgerRepo.findAllByOrderBySequenceNumberAsc()).thenReturn(List.of(entry1, entry2));

        LedgerService.VerifyResult result = ledgerService.verifyChain();

        assertThat(result.status()).isEqualTo("INVALID");
    }
}
