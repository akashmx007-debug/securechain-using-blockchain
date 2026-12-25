// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {AccessControlEnumerable} from "@openzeppelin/contracts/access/extensions/AccessControlEnumerable.sol";
import {Structure} from "./Structure.sol";

/// @title Securechain supply chain
/// @notice Follows each product from its manufacturer to its customer in nine signed steps.
/// @dev Two rules protect the record. A step is accepted only directly after the step before it,
/// and only from the account responsible for it. Roles are granted and revoked by the
/// administrator, which is the account that deployed the contract.
contract SupplyChain is AccessControlEnumerable {
    bytes32 public constant MANUFACTURER_ROLE = keccak256("MANUFACTURER_ROLE");
    bytes32 public constant THIRD_PARTY_ROLE = keccak256("THIRD_PARTY_ROLE");
    bytes32 public constant DELIVERY_HUB_ROLE = keccak256("DELIVERY_HUB_ROLE");
    bytes32 public constant CUSTOMER_ROLE = keccak256("CUSTOMER_ROLE");

    int32 private constant MAX_LONGITUDE = 180_000_000;
    int32 private constant MAX_LATITUDE = 90_000_000;

    /// @notice How many products exist. Product IDs run from 1 to this number.
    uint256 public productCount;

    mapping(uint256 uid => Structure.Product) private _products;
    mapping(uint256 uid => Structure.Step[]) private _steps;

    /// @notice Emitted once for every step, so a product's history can be found by its ID.
    event StepRecorded(
        uint256 indexed uid,
        Structure.State indexed state,
        address indexed actor,
        int32 longitude,
        int32 latitude
    );

    error ProductNotFound(uint256 uid);
    error WrongStep(uint256 uid, Structure.State current, Structure.State required);
    error NotYourProduct(uint256 uid, address responsible);
    error TextRequired();
    error InvalidLocation(int32 longitude, int32 latitude);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    // ------------------------------------------------------------------ the nine steps

    /// @notice Step 1: a manufacturer registers a new product and becomes its owner.
    function manufactureProduct(
        string calldata manufacturerName,
        string calldata manufacturerDetails,
        int32 longitude,
        int32 latitude,
        string calldata productName,
        uint128 productCode,
        uint128 productPrice,
        string calldata productCategory
    ) external onlyRole(MANUFACTURER_ROLE) {
        if (
            bytes(manufacturerName).length == 0 ||
            bytes(manufacturerDetails).length == 0 ||
            bytes(productName).length == 0 ||
            bytes(productCategory).length == 0
        ) revert TextRequired();
        _checkLocation(longitude, latitude);

        uint256 uid = ++productCount;
        Structure.Product storage product = _products[uid];
        product.manufacturer = msg.sender;
        product.productCode = productCode;
        product.productPrice = productPrice;
        product.manufacturerName = manufacturerName;
        product.manufacturerDetails = manufacturerDetails;
        product.productName = productName;
        product.productCategory = productCategory;

        _record(uid, Structure.State.Manufactured, longitude, latitude);
    }

    /// @notice Step 2: any third party buys a product that is on sale.
    function purchaseByThirdParty(uint256 uid) external onlyRole(THIRD_PARTY_ROLE) {
        _productAt(uid, Structure.State.Manufactured).thirdParty = msg.sender;
        _record(uid, Structure.State.PurchasedByThirdParty, 0, 0);
    }

    /// @notice Step 3: the manufacturer ships the product to the third party that bought it.
    function shipToThirdParty(uint256 uid) external onlyRole(MANUFACTURER_ROLE) {
        _onlyBy(uid, _productAt(uid, Structure.State.PurchasedByThirdParty).manufacturer);
        _record(uid, Structure.State.ShippedByManufacturer, 0, 0);
    }

    /// @notice Step 4: the third party confirms arrival, says where, and becomes the owner.
    function receiveByThirdParty(
        uint256 uid,
        int32 longitude,
        int32 latitude
    ) external onlyRole(THIRD_PARTY_ROLE) {
        _onlyBy(uid, _productAt(uid, Structure.State.ShippedByManufacturer).thirdParty);
        _checkLocation(longitude, latitude);
        _record(uid, Structure.State.ReceivedByThirdParty, longitude, latitude);
    }

    /// @notice Step 5: any customer buys a product that a third party has on sale.
    function purchaseByCustomer(uint256 uid) external onlyRole(CUSTOMER_ROLE) {
        _productAt(uid, Structure.State.ReceivedByThirdParty).customer = msg.sender;
        _record(uid, Structure.State.PurchasedByCustomer, 0, 0);
    }

    /// @notice Step 6: the third party ships the sold product to a delivery hub.
    function shipByThirdParty(uint256 uid) external onlyRole(THIRD_PARTY_ROLE) {
        _onlyBy(uid, _productAt(uid, Structure.State.PurchasedByCustomer).thirdParty);
        _record(uid, Structure.State.ShippedByThirdParty, 0, 0);
    }

    /// @notice Step 7: a delivery hub confirms arrival, says where, and becomes the owner.
    function receiveByDeliveryHub(
        uint256 uid,
        int32 longitude,
        int32 latitude
    ) external onlyRole(DELIVERY_HUB_ROLE) {
        _productAt(uid, Structure.State.ShippedByThirdParty).deliveryHub = msg.sender;
        _checkLocation(longitude, latitude);
        _record(uid, Structure.State.ReceivedByDeliveryHub, longitude, latitude);
    }

    /// @notice Step 8: the same delivery hub sends the product out to its customer.
    function shipByDeliveryHub(uint256 uid) external onlyRole(DELIVERY_HUB_ROLE) {
        _onlyBy(uid, _productAt(uid, Structure.State.ReceivedByDeliveryHub).deliveryHub);
        _record(uid, Structure.State.ShippedByDeliveryHub, 0, 0);
    }

    /// @notice Step 9: the customer confirms delivery and becomes the owner. Nothing can follow.
    function receiveByCustomer(uint256 uid) external onlyRole(CUSTOMER_ROLE) {
        _onlyBy(uid, _productAt(uid, Structure.State.ShippedByDeliveryHub).customer);
        _record(uid, Structure.State.ReceivedByCustomer, 0, 0);
    }

    // ------------------------------------------------------------------ reading

    /// @notice One product with its current owner and every step so far.
    function getProduct(uint256 uid) public view returns (Structure.ProductView memory) {
        if (_products[uid].manufacturer == address(0)) revert ProductNotFound(uid);
        return Structure.ProductView(uid, ownerOf(uid), _products[uid], _steps[uid]);
    }

    /// @notice Up to `limit` products in ID order, starting at `firstUid`. Empty past the end.
    function getProducts(
        uint256 firstUid,
        uint256 limit
    ) external view returns (Structure.ProductView[] memory page) {
        if (firstUid == 0 || firstUid > productCount) return page;
        uint256 left = productCount - firstUid + 1;
        page = new Structure.ProductView[](limit < left ? limit : left);
        for (uint256 i = 0; i < page.length; ++i) page[i] = getProduct(firstUid + i);
    }

    /// @notice Who owns the product now. Ownership passes on when a delivery is confirmed.
    function ownerOf(uint256 uid) public view returns (address) {
        Structure.Product storage product = _products[uid];
        if (product.manufacturer == address(0)) revert ProductNotFound(uid);
        if (product.state < Structure.State.ReceivedByThirdParty) return product.manufacturer;
        if (product.state < Structure.State.ReceivedByDeliveryHub) return product.thirdParty;
        if (product.state < Structure.State.ReceivedByCustomer) return product.deliveryHub;
        return product.customer;
    }

    // ------------------------------------------------------------------ rules

    function _productAt(
        uint256 uid,
        Structure.State required
    ) private view returns (Structure.Product storage product) {
        product = _products[uid];
        if (product.manufacturer == address(0)) revert ProductNotFound(uid);
        if (product.state != required) revert WrongStep(uid, product.state, required);
    }

    function _onlyBy(uint256 uid, address responsible) private view {
        if (msg.sender != responsible) revert NotYourProduct(uid, responsible);
    }

    function _checkLocation(int32 longitude, int32 latitude) private pure {
        if (
            longitude < -MAX_LONGITUDE ||
            longitude > MAX_LONGITUDE ||
            latitude < -MAX_LATITUDE ||
            latitude > MAX_LATITUDE
        ) revert InvalidLocation(longitude, latitude);
    }

    function _record(
        uint256 uid,
        Structure.State state,
        int32 longitude,
        int32 latitude
    ) private {
        _products[uid].state = state;
        _steps[uid].push(Structure.Step(msg.sender, uint32(block.timestamp), longitude, latitude));
        emit StepRecorded(uid, state, msg.sender, longitude, latitude);
    }
}
