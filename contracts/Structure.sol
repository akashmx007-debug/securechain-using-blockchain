// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title Data types shared by the supply chain contract
library Structure {
    /// @dev The nine steps, in the only order they may happen.
    enum State {
        Manufactured,
        PurchasedByThirdParty,
        ShippedByManufacturer,
        ReceivedByThirdParty,
        PurchasedByCustomer,
        ShippedByThirdParty,
        ReceivedByDeliveryHub,
        ShippedByDeliveryHub,
        ReceivedByCustomer
    }

    /// @dev One signed step. Fits in a single storage slot.
    /// Longitude and latitude are degrees multiplied by 1,000,000. They are only meaningful for
    /// the steps that record a place: Manufactured, ReceivedByThirdParty and ReceivedByDeliveryHub.
    struct Step {
        address actor;
        uint32 timestamp;
        int32 longitude;
        int32 latitude;
    }

    struct Product {
        address manufacturer;
        State state;
        address thirdParty;
        address deliveryHub;
        address customer;
        uint128 productCode;
        uint128 productPrice;
        string manufacturerName;
        string manufacturerDetails;
        string productName;
        string productCategory;
    }

    /// @dev Everything the app needs about one product, returned by a single call.
    struct ProductView {
        uint256 uid;
        address owner;
        Product product;
        Step[] steps;
    }
}
