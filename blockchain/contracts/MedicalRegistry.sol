// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title MedicalRegistry
 * @dev Stores immutable medical record hashes and IPFS CIDs.
 */
contract MedicalRegistry {
    string public constant CONTRACT_VERSION = "1.0.0";

    uint256 private recordCounter;

    enum UserRole {
        NONE,
        PATIENT,
        DOCTOR,
        LAB
    }

    struct Record {
        uint256 recordId;
        string recordHash;
        string cid;
        address patientWallet;
        address uploaderWallet;
        uint256 timestamp;
        string recordType;
        string version;
    }

    // Mapping from SHA256 hash -> Record
    mapping(string => Record) private records;

    // Mapping patient -> record hashes
    mapping(address => string[]) private patientRecords;

    // User role registry
    mapping(address => UserRole) public userRoles;

    // Patient access approvals
    mapping(address => mapping(address => bool))
        public patientApprovals;

    event RecordAdded(
        uint256 indexed recordId,
        string indexed recordHash,
        string cid,
        address indexed patientWallet,
        address uploaderWallet,
        uint256 timestamp,
        string recordType
    );

    event AccessGranted(
        address indexed patientWallet,
        address indexed operator
    );

    event AccessRevoked(
        address indexed patientWallet,
        address indexed operator
    );

    event UserRegistered(
        address indexed wallet,
        UserRole role
    );

    /**
     * @dev Register user role
     */
    function registerUser(UserRole role) external {
        userRoles[msg.sender] = role;

        emit UserRegistered(
            msg.sender,
            role
        );
    }

    /**
     * @dev Grant access to another wallet
     */
    function grantAccess(address user) external {
        require(
            user != address(0),
            "Invalid address"
        );

        patientApprovals[msg.sender][user] = true;

        emit AccessGranted(
            msg.sender,
            user
        );
    }

    /**
     * @dev Revoke access
     */
    function revokeAccess(address user) external {
        patientApprovals[msg.sender][user] = false;

        emit AccessRevoked(
            msg.sender,
            user
        );
    }

    /**
     * @dev Add a medical record
     */
    function addRecord(
        string memory _recordHash,
        string memory _cid,
        address _patientWallet,
        string memory _recordType
    ) external {
        require(
            bytes(_recordHash).length > 0,
            "Hash cannot be empty"
        );

        require(
            bytes(_cid).length > 0,
            "CID cannot be empty"
        );

        require(
            _patientWallet != address(0),
            "Invalid patient wallet"
        );

        require(
            bytes(records[_recordHash].recordHash).length == 0,
            "Record already exists"
        );

        recordCounter++;

        Record memory newRecord = Record({
            recordId: recordCounter,
            recordHash: _recordHash,
            cid: _cid,
            patientWallet: _patientWallet,
            uploaderWallet: msg.sender,
            timestamp: block.timestamp,
            recordType: _recordType,
            version: CONTRACT_VERSION
        });

        records[_recordHash] = newRecord;

        patientRecords[_patientWallet].push(
            _recordHash
        );

        emit RecordAdded(
            recordCounter,
            _recordHash,
            _cid,
            _patientWallet,
            msg.sender,
            block.timestamp,
            _recordType
        );
    }

    /**
     * @dev Retrieve record details by hash
     */
    function getRecord(
        string memory _recordHash
    )
        external
        view
        returns (Record memory)
    {
        require(
            bytes(records[_recordHash].recordHash).length > 0,
            "Record not found"
        );

        return records[_recordHash];
    }

    /**
     * @dev Verify that a SHA256 record hash exists on-chain
     */
    function verifyRecord(
        string memory _recordHash
    )
        external
        view
        returns (bool)
    {
        Record memory rec =
            records[_recordHash];

        if (
            bytes(rec.recordHash).length == 0
        ) {
            return false;
        }

        return (
            keccak256(bytes(rec.recordHash))
            ==
            keccak256(bytes(_recordHash))
        );
    }

    /**
     * @dev Get all record hashes belonging to a patient
     */
    function getPatientRecords(
        address _patientWallet
    )
        external
        view
        returns (string[] memory)
    {
        return patientRecords[_patientWallet];
    }

    /**
     * @dev Check if operator has patient approval
     */
    function hasAccess(
        address patient,
        address operator
    )
        external
        view
        returns (bool)
    {
        return patientApprovals[patient][operator];
    }

    /**
     * @dev Current record count
     */
    function getRecordCount()
        external
        view
        returns (uint256)
    {
        return recordCounter;
    }
}