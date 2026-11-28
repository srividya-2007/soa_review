package com.prosumer.market.service;

import com.prosumer.market.client.SettlementServiceClient;
import com.prosumer.market.dto.MatchResult;
import com.prosumer.market.entity.EnergyListing;
import com.prosumer.market.entity.EnergyOrder;
import com.prosumer.market.entity.EnergyTransaction;
import com.prosumer.market.repository.EnergyListingRepository;
import com.prosumer.market.repository.EnergyOrderRepository;
import com.prosumer.market.repository.EnergyTransactionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MatchingServiceTest {

    @Mock
    private EnergyOrderRepository orderRepo;

    @Mock
    private EnergyListingRepository listingRepo;

    @Mock
    private EnergyTransactionRepository txRepo;

    @Mock
    private SettlementServiceClient settlementClient;

    @InjectMocks
    private MatchingService matchingService;

    private UUID orderId;
    private UUID buyerId;
    private UUID sellerId;

    @BeforeEach
    void setUp() {
        orderId = UUID.randomUUID();
        buyerId = UUID.randomUUID();
        sellerId = UUID.randomUUID();
    }

    @Test
    @DisplayName("doMatch: successfully matches buy order with matching sell listing")
    void matchOrder_FullMatch_Success() {
        EnergyOrder order = new EnergyOrder();
        order.setBuyerId(buyerId);
        order.setRequestedEnergyKwh(new BigDecimal("10.0000"));
        order.setRemainingEnergyKwh(new BigDecimal("10.0000"));
        order.setMaximumPricePerKwh(new BigDecimal("5.0000"));
        order.setStatus(EnergyOrder.Status.OPEN);

        EnergyListing listing = new EnergyListing();
        listing.setSellerId(sellerId);
        listing.setEnergyAmountKwh(new BigDecimal("10.0000"));
        listing.setAvailableAmountKwh(new BigDecimal("10.0000"));
        listing.setPricePerKwh(new BigDecimal("4.5000"));
        listing.setStatus(EnergyListing.Status.OPEN);

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(order));
        when(listingRepo.findMatchableListings(order.getMaximumPricePerKwh())).thenReturn(List.of(listing));
        when(txRepo.save(any(EnergyTransaction.class))).thenAnswer(invocation -> {
            EnergyTransaction tx = invocation.getArgument(0);
            ReflectionTestUtils.setField(tx, "id", UUID.randomUUID());
            ReflectionTestUtils.setField(tx, "totalAmount", tx.getEnergyKwh().multiply(tx.getPricePerKwh()));
            return tx;
        });
        when(settlementClient.settle(any())).thenReturn(UUID.randomUUID());

        MatchResult result = matchingService.matchOrder(orderId);

        assertThat(result).isNotNull();
        assertThat(result.matchingStatus()).isEqualTo("FULLY_MATCHED");
        assertThat(result.matches()).hasSize(1);
        assertThat(order.getRemainingEnergyKwh()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(order.getStatus()).isEqualTo(EnergyOrder.Status.MATCHED);
        assertThat(listing.getAvailableAmountKwh()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(listing.getStatus()).isEqualTo(EnergyListing.Status.MATCHED);

        verify(orderRepo).save(order);
        verify(listingRepo).save(listing);
        verify(settlementClient).settle(any());
    }

    @Test
    @DisplayName("doMatch: skips listing if buyer is the seller (self-trade prevention)")
    void matchOrder_SkipsSelfTrade() {
        EnergyOrder order = new EnergyOrder();
        order.setBuyerId(buyerId);
        order.setRequestedEnergyKwh(new BigDecimal("5.0000"));
        order.setRemainingEnergyKwh(new BigDecimal("5.0000"));
        order.setMaximumPricePerKwh(new BigDecimal("5.0000"));
        order.setStatus(EnergyOrder.Status.OPEN);

        EnergyListing selfListing = new EnergyListing();
        selfListing.setSellerId(buyerId); // Same as buyer
        selfListing.setEnergyAmountKwh(new BigDecimal("5.0000"));
        selfListing.setAvailableAmountKwh(new BigDecimal("5.0000"));
        selfListing.setPricePerKwh(new BigDecimal("4.0000"));
        selfListing.setStatus(EnergyListing.Status.OPEN);

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(order));
        when(listingRepo.findMatchableListings(order.getMaximumPricePerKwh())).thenReturn(List.of(selfListing));

        MatchResult result = matchingService.matchOrder(orderId);

        assertThat(result.matchingStatus()).isEqualTo("NO_MATCH");
        assertThat(result.matches()).isEmpty();
        assertThat(order.getRemainingEnergyKwh()).isEqualByComparingTo(new BigDecimal("5.0000"));
        verify(settlementClient, never()).settle(any());
    }

    @Test
    @DisplayName("doMatch: throws BAD_REQUEST 400 when order is already MATCHED")
    void matchOrder_ThrowsBadRequest_WhenAlreadyMatched() {
        EnergyOrder order = new EnergyOrder();
        order.setStatus(EnergyOrder.Status.MATCHED);

        when(orderRepo.findById(orderId)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> matchingService.matchOrder(orderId))
                .isInstanceOf(ResponseStatusException.class)
                .matches(e -> ((ResponseStatusException) e).getStatusCode() == HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("doMatch: throws NOT_FOUND 404 when order does not exist")
    void matchOrder_ThrowsNotFound_WhenOrderDoesNotExist() {
        when(orderRepo.findById(orderId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> matchingService.matchOrder(orderId))
                .isInstanceOf(ResponseStatusException.class)
                .matches(e -> ((ResponseStatusException) e).getStatusCode() == HttpStatus.NOT_FOUND);
    }
}
