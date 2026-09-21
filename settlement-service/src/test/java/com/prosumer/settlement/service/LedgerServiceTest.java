package com.prosumer.settlement.service;

import com.prosumer.settlement.entity.LedgerEntry;
import com.prosumer.settlement.entity.Settlement;
import com.prosumer.settlement.repository.LedgerEntryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class LedgerServiceTest {

    @Mock LedgerEntryRepository ledgerRepo;

    @InjectMocks LedgerService ledgerService;

    private Settlement makeSettlement(UUID txId, BigDecimal kwh, BigDecimal amount) {
        Settlement s = new Settlement();
        try {
            var idF = Settlement.class.getDeclaredField("id");
            idF.setAccessible(true);
            idF.set(s, UUID.randomUUID());
        } catch (Exception e) { throw new RuntimeException(e); }
        s.setTransactionId(txId);
        s.setBuyerId(UUID.randomUUID());
        s.setSellerId(UUID.randomUUID());
        s.setEnergyKwh(kwh);
        s.setTotalAmount(amount);
        return s;
    }

    // ── Hash computation ──────────────────────────────────────────────────────

    @Test
    void hashIsReproducibleWithSameInputs() {
        UUID txId   = UUID.fromString("11111111-1111-1111-1111-111111111111");
        UUID buyer  = UUID.fromString("22222222-2222-2222-2222-222222222222");
        UUID seller = UUID.fromString("33333333-3333-3333-3333-333333333333");
        BigDecimal kwh    = new BigDecimal("5.0000");
        BigDecimal amount = new BigDecimal("40.0000");
        String prev = LedgerService.GENESIS_HASH;

        String h1 = ledgerService.computeHash(txId, buyer, seller, kwh, amount, prev);
        String h2 = ledgerService.computeHash(txId, buyer, seller, kwh, amount, prev);

        assertThat(h1).isEqualTo(h2).hasSize(64);
    }

    @Test
    void hashChangeWhenTotalAmountTampered() {
        UUID txId   = UUID.randomUUID();
        UUID buyer  = UUID.randomUUID();
        UUID seller = UUID.randomUUID();
        BigDecimal kwh    = new BigDecimal("5.0000");
        String prev = LedgerService.GENESIS_HASH;

        String h1 = ledgerService.computeHash(txId, buyer, seller, kwh, new BigDecimal("40.0000"), prev);
        String h2 = ledgerService.computeHash(txId, buyer, seller, kwh, new BigDecimal("99.9999"), prev); // tampered

        assertThat(h1).isNotEqualTo(h2);
    }

    // ── Genesis block ─────────────────────────────────────────────────────────

    @Test
    void genesisHash_isAllZeros() {
        assertThat(LedgerService.GENESIS_HASH).hasSize(64).matches("[0]+");
    }

    @Test
    void firstEntry_useGenesisAsPreviousHash() {
        when(ledgerRepo.findTopByOrderBySequenceNumberDesc()).thenReturn(Optional.empty());
        when(ledgerRepo.save(any())).thenAnswer(i -> i.getArgument(0));

        Settlement s = makeSettlement(UUID.randomUUID(), new BigDecimal("5.0"), new BigDecimal("40.0"));

        LedgerEntry entry = ledgerService.appendEntry(s);

        assertThat(entry.getPreviousHash()).isEqualTo(LedgerService.GENESIS_HASH);
    }

    // ── Chain verification ────────────────────────────────────────────────────

    @Test
    void emptyChain_isValid() {
        when(ledgerRepo.findAllByOrderBySequenceNumberAsc()).thenReturn(List.of());

        LedgerService.VerifyResult result = ledgerService.verifyChain();

        assertThat(result.status()).isEqualTo("VALID");
        assertThat(result.checkedCount()).isEqualTo(0);
    }

    @Test
    void validChain_returnsValid() {
        // Build a 3-entry chain with correct previousHash links
        String h0 = LedgerService.GENESIS_HASH;
        String h1 = "a".repeat(64);
        String h2 = "b".repeat(64);

        List<LedgerEntry> entries = new ArrayList<>();
        entries.add(makeEntry(1L, h1, h0));
        entries.add(makeEntry(2L, h2, h1));
        entries.add(makeEntry(3L, "c".repeat(64), h2));

        when(ledgerRepo.findAllByOrderBySequenceNumberAsc()).thenReturn(entries);

        LedgerService.VerifyResult result = ledgerService.verifyChain();

        assertThat(result.status()).isEqualTo("VALID");
        assertThat(result.checkedCount()).isEqualTo(3);
    }

    @Test
    void tamperedEntry_returnsInvalid() {
        // Entry #2 has wrong previousHash — chain broken
        String h0 = LedgerService.GENESIS_HASH;
        String h1 = "a".repeat(64);
        String tampered = "z".repeat(64); // should be h1, not this

        List<LedgerEntry> entries = new ArrayList<>();
        entries.add(makeEntry(1L, h1, h0));
        entries.add(makeEntry(2L, "b".repeat(64), tampered)); // broken link

        when(ledgerRepo.findAllByOrderBySequenceNumberAsc()).thenReturn(entries);

        LedgerService.VerifyResult result = ledgerService.verifyChain();

        assertThat(result.status()).isEqualTo("INVALID");
        assertThat(result.checkedCount()).isLessThan(2);
    }

    // ── Helper ────────────────────────────────────────────────────────────────

    private LedgerEntry makeEntry(long seq, String hash, String prevHash) {
        LedgerEntry e = new LedgerEntry();
        e.setSettlementId(UUID.randomUUID());
        e.setTransactionHash(hash);
        e.setPreviousHash(prevHash);
        e.setSequenceNumber(seq);
        return e;
    }
}
