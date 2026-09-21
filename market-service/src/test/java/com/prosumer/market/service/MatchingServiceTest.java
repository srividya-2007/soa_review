package com.prosumer.market.service;

import com.prosumer.market.client.SettlementServiceClient;
import com.prosumer.market.entity.EnergyListing;
import com.prosumer.market.entity.EnergyOrder;
import com.prosumer.market.entity.EnergyTransaction;
import com.prosumer.market.repository.EnergyListingRepository;
import com.prosumer.market.repository.EnergyOrderRepository;
import com.prosumer.market.repository.EnergyTransactionRepository;
import com.prosumer.market.dto.MatchResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MatchingServiceTest {

    @Mock EnergyOrderRepository orderRepo;
    @Mock EnergyListingRepository listingRepo;
    @Mock EnergyTransactionRepository txRepo;
    @Mock SettlementServiceClient settlementClient;

    @InjectMocks MatchingService matchingService;

    private UUID buyerId;
    private UUID sellerId;
    private UUID orderId;

    @BeforeEach
    void setUp() {
        buyerId  = UUID.randomUUID();
        sellerId = UUID.randomUUID();
        orderId  = UUID.randomUUID();
    }

    // ── Helper builders ───────────────────────────────────────────────────────

    private EnergyOrder order(BigDecimal requested, BigDecimal maxPrice) {
        EnergyOrder o = new EnergyOrder();
        o.setBuyerId(buyerId);
        o.setRequestedEnergyKwh(requested);
        o.setRemainingEnergyKwh(requested);
        o.setMaximumPricePerKwh(maxPrice);
        o.setStatus(EnergyOrder.Status.OPEN);
        return o;
    }

    private EnergyListing listing(BigDecimal amount, BigDecimal price) {
        EnergyListing l = new EnergyListing();
        l.setSellerId(sellerId);
        l.setEnergyAmountKwh(amount);
        l.setAvailableAmountKwh(amount);
        l.setPricePerKwh(price);
        l.setStatus(EnergyListing.Status.OPEN);
        return l;
    }

    private EnergyTransaction savedTx(UUID buyerId, UUID sellerId, BigDecimal kwh, BigDecimal price) {
        EnergyTransaction tx = new EnergyTransaction();
        tx.setOrderId(orderId);
        tx.setListingId(UUID.randomUUID());
        tx.setBuyerId(buyerId);
        tx.setSellerId(sellerId);
        tx.setEnergyKwh(kwh);
        tx.setPricePerKwh(price);
        // simulate @PrePersist
        try {
            var f = EnergyTransaction.class.getDeclaredField("totalAmount");
            f.setAccessible(true);
            f.set(tx, kwh.multiply(price));
            var id = EnergyTransaction.class.getDeclaredField("id");
            id.setAccessible(true);
            id.set(tx, UUID.randomUUID());
        } catch (Exception e) { throw new RuntimeException(e); }
        return tx;
    }

    // ── Tests ─────────────────────────────────────────────────────────────────

    @Test
    void fullMatch_singleListing() {
        // GIVEN
        EnergyOrder o = order(new BigDecimal("5.0"), new BigDecimal("10.0"));
        EnergyListing l = listing(new BigDecimal("5.0"), new BigDecimal("8.0"));
        EnergyTransaction tx = savedTx(buyerId, sellerId, new BigDecimal("5.0"), new BigDecimal("8.0"));

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(o));
        when(listingRepo.findMatchableListings(o.getMaximumPricePerKwh())).thenReturn(List.of(l));
        when(listingRepo.save(any())).thenReturn(l);
        when(txRepo.save(any())).thenReturn(tx);
        when(orderRepo.save(any())).thenReturn(o);
        when(settlementClient.settle(any())).thenReturn(UUID.randomUUID());

        // WHEN
        MatchResult result = matchingService.matchOrder(orderId);

        // THEN
        assertThat(result.matchingStatus()).isEqualTo("FULLY_MATCHED");
        assertThat(result.matches()).hasSize(1);
        assertThat(o.getRemainingEnergyKwh()).isEqualByComparingTo("0.0");
        assertThat(l.getAvailableAmountKwh()).isEqualByComparingTo("0.0");
    }

    @Test
    void partialMatch_spanningMultipleListings() {
        // GIVEN: order for 10 kWh, two listings of 6 kWh each
        EnergyOrder o = order(new BigDecimal("10.0"), new BigDecimal("10.0"));
        EnergyListing l1 = listing(new BigDecimal("6.0"), new BigDecimal("8.0"));
        EnergyListing l2 = listing(new BigDecimal("6.0"), new BigDecimal("9.0"));
        EnergyTransaction tx1 = savedTx(buyerId, sellerId, new BigDecimal("6.0"), new BigDecimal("8.0"));
        EnergyTransaction tx2 = savedTx(buyerId, sellerId, new BigDecimal("4.0"), new BigDecimal("9.0"));

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(o));
        when(listingRepo.findMatchableListings(o.getMaximumPricePerKwh())).thenReturn(List.of(l1, l2));
        when(listingRepo.save(any())).thenAnswer(i -> i.getArgument(0));
        when(txRepo.save(any())).thenReturn(tx1).thenReturn(tx2);
        when(orderRepo.save(any())).thenReturn(o);
        when(settlementClient.settle(any())).thenReturn(UUID.randomUUID());

        // WHEN
        MatchResult result = matchingService.matchOrder(orderId);

        // THEN: order fully matched across 2 listings
        assertThat(result.matchingStatus()).isEqualTo("FULLY_MATCHED");
        assertThat(result.matches()).hasSize(2);
        // First listing fully consumed, second partially consumed
        assertThat(l1.getAvailableAmountKwh()).isEqualByComparingTo("0.0");
        assertThat(l2.getAvailableAmountKwh()).isEqualByComparingTo("2.0");
    }

    @Test
    void noMatch_whenNoListingsWithinMaxPrice() {
        // GIVEN: listing price 12, order max 10 — no match
        EnergyOrder o = order(new BigDecimal("5.0"), new BigDecimal("10.0"));

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(o));
        when(listingRepo.findMatchableListings(o.getMaximumPricePerKwh())).thenReturn(List.of());
        when(orderRepo.save(any())).thenReturn(o);

        MatchResult result = matchingService.matchOrder(orderId);

        assertThat(result.matchingStatus()).isEqualTo("NO_MATCH");
        assertThat(result.matches()).isEmpty();
    }

    @Test
    void matchAlreadyMatchedOrder_throwsBadRequest() {
        EnergyOrder o = order(new BigDecimal("5.0"), new BigDecimal("10.0"));
        o.setStatus(EnergyOrder.Status.MATCHED);

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(o));

        assertThatThrownBy(() -> matchingService.matchOrder(orderId))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("MATCHED");
    }

    @Test
    void matchCancelledOrder_throwsBadRequest() {
        EnergyOrder o = order(new BigDecimal("5.0"), new BigDecimal("10.0"));
        o.setStatus(EnergyOrder.Status.CANCELLED);

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(o));

        assertThatThrownBy(() -> matchingService.matchOrder(orderId))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("CANCELLED");
    }

    @Test
    void buyerCannotMatchOwnListing() {
        // GIVEN: listing has same sellerId as order's buyerId
        EnergyOrder o = order(new BigDecimal("5.0"), new BigDecimal("10.0"));
        EnergyListing selfListing = listing(new BigDecimal("5.0"), new BigDecimal("8.0"));
        selfListing.setSellerId(buyerId); // same as buyer!

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(o));
        when(listingRepo.findMatchableListings(o.getMaximumPricePerKwh())).thenReturn(List.of(selfListing));
        when(orderRepo.save(any())).thenReturn(o);

        MatchResult result = matchingService.matchOrder(orderId);

        assertThat(result.matchingStatus()).isEqualTo("NO_MATCH");
        assertThat(result.matches()).isEmpty();
    }

    @Test
    void settlementFailure_marksTransactionFailed() {
        EnergyOrder o = order(new BigDecimal("5.0"), new BigDecimal("10.0"));
        EnergyListing l = listing(new BigDecimal("5.0"), new BigDecimal("8.0"));
        EnergyTransaction tx = savedTx(buyerId, sellerId, new BigDecimal("5.0"), new BigDecimal("8.0"));

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(o));
        when(listingRepo.findMatchableListings(any())).thenReturn(List.of(l));
        when(listingRepo.save(any())).thenReturn(l);
        when(txRepo.save(any())).thenReturn(tx);
        when(orderRepo.save(any())).thenReturn(o);
        when(settlementClient.settle(any())).thenReturn(null); // settlement fails

        matchingService.matchOrder(orderId);

        // Verify tx.save called twice: once initial, once to mark FAILED
        verify(txRepo, times(2)).save(any());
    }
}
