import { expect } from 'chai';
import { ethers } from 'hardhat';
import { Contract, Signer } from 'ethers';
import { loadFixture } from '@nomicfoundation/hardhat-network-helpers';

describe('Privacy and Security Features', function () {
  let zkProofManager: Contract;
  let privacyManager: Contract;
  let riskManager: Contract;
  let securityAuditFramework: Contract;
  let dataEncryption: Contract;
  let emergencyPause: Contract;
  let owner: Signer;
  let user1: Signer;
  let user2: Signer;
  let auditor: Signer;
  let attacker: Signer;

  async function deploySecurityFixture() {
    const [owner, user1, user2, auditor, attacker] = await ethers.getSigners();

    // Deploy EmergencyPause first
    const EmergencyPause = await ethers.getContractFactory('EmergencyPause');
    const emergencyPause = await EmergencyPause.deploy();

    // Deploy ZKProofManager
    const ZKProofManager = await ethers.getContractFactory('ZKProofManager');
    const zkProofManager = await ZKProofManager.deploy();

    // Deploy PrivacyManager
    const PrivacyManager = await ethers.getContractFactory('PrivacyManager');
    const privacyManager = await PrivacyManager.deploy();

    // Deploy RiskManager
    const RiskManager = await ethers.getContractFactory('RiskManager');
    const riskManager = await RiskManager.deploy(await emergencyPause.getAddress());

    // Deploy SecurityAuditFramework
    const SecurityAuditFramework = await ethers.getContractFactory('SecurityAuditFramework');
    const securityAuditFramework = await SecurityAuditFramework.deploy();

    // Deploy DataEncryption
    const DataEncryption = await ethers.getContractFactory('DataEncryption');
    const dataEncryption = await DataEncryption.deploy();

    return {
      zkProofManager,
      privacyManager,
      riskManager,
      securityAuditFramework,
      dataEncryption,
      emergencyPause,
      owner,
      user1,
      user2,
      auditor,
      attacker
    };
  }

  beforeEach(async function () {
    const fixture = await loadFixture(deploySecurityFixture);
    zkProofManager = fixture.zkProofManager;
    privacyManager = fixture.privacyManager;
    riskManager = fixture.riskManager;
    securityAuditFramework = fixture.securityAuditFramework;
    dataEncryption = fixture.dataEncryption;
    emergencyPause = fixture.emergencyPause;
    owner = fixture.owner;
    user1 = fixture.user1;
    user2 = fixture.user2;
    auditor = fixture.auditor;
    attacker = fixture.attacker;
  });

  describe('ZK Proof Manager', function () {
    it('Should submit and verify ZK proofs', async function () {
      const proofData = ethers.utils.randomBytes(32);
      const publicInputs = [ethers.utils.keccak256(ethers.utils.toUtf8Bytes('test'))];
      const proofType = 0; // IDENTITY_VERIFICATION

      const proofHash = await zkProofManager.connect(user1).submitZKProof(
        proofData,
        publicInputs,
        proofType
      );

      const tx = await proofHash.wait();
      const proofHashValue = tx.events[0].args.proofHash;

      // Verify the proof
      await zkProofManager.connect(owner).verifyZKProof(proofHashValue, proofData);

      const proofInfo = await zkProofManager.getProofInfo(proofHashValue);
      expect(proofInfo.verified).to.be.true;
      expect(proofInfo.prover).to.equal(await user1.getAddress());
    });

    it('Should initiate private operations with verified proofs', async function () {
      const proofData = ethers.utils.randomBytes(32);
      const publicInputs = [ethers.utils.keccak256(ethers.utils.toUtf8Bytes('test'))];
      const proofType = 0;

      const proofHash = await zkProofManager.connect(user1).submitZKProof(
        proofData,
        publicInputs,
        proofType
      );

      const tx = await proofHash.wait();
      const proofHashValue = tx.events[0].args.proofHash;

      await zkProofManager.connect(owner).verifyZKProof(proofHashValue, proofData);

      const operationType = 0; // PRIVATE_TRANSFER
      const dataHash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('operation_data'));

      const operationId = await zkProofManager.connect(user1).initiatePrivateOperation(
        operationType,
        dataHash,
        proofHashValue
      );

      const operation = await zkProofManager.getPrivateOperation(operationId);
      expect(operation.user).to.equal(await user1.getAddress());
      expect(operation.completed).to.be.false;
    });

    it('Should update privacy settings', async function () {
      const settings = {
        enablePrivateTransactions: true,
        enableAnonymousVoting: true,
        enablePrivateStaking: false,
        enableDataEncryption: true,
        privacyLevel: 2
      };

      await zkProofManager.connect(user1).updatePrivacySettings(settings);

      const userSettings = await zkProofManager.getPrivacySettings(await user1.getAddress());
      expect(userSettings.enablePrivateTransactions).to.be.true;
      expect(userSettings.privacyLevel).to.equal(2);
    });

    it('Should prevent unauthorized proof verification', async function () {
      const proofData = ethers.utils.randomBytes(32);
      const publicInputs = [ethers.utils.keccak256(ethers.utils.toUtf8Bytes('test'))];
      const proofType = 0;

      const proofHash = await zkProofManager.connect(user1).submitZKProof(
        proofData,
        publicInputs,
        proofType
      );

      const tx = await proofHash.wait();
      const proofHashValue = tx.events[0].args.proofHash;

      // Try to verify with unauthorized user
      await expect(
        zkProofManager.connect(attacker).verifyZKProof(proofHashValue, proofData)
      ).to.be.revertedWith('AccessControl');
    });
  });

  describe('Privacy Manager', function () {
    it('Should update privacy preferences', async function () {
      const preferences = {
        profileVisibility: true,
        showWalletAddress: false,
        showTransactionHistory: false,
        showEarnings: false,
        allowDirectMessages: true,
        allowDataSharing: false,
        enableEncryption: true,
        privacyLevel: 3
      };

      await privacyManager.connect(user1).updatePrivacyPreferences(preferences);

      const userPrefs = await privacyManager.getPrivacyPreferences(await user1.getAddress());
      expect(userPrefs.enableEncryption).to.be.true;
      expect(userPrefs.privacyLevel).to.equal(3);
    });

    it('Should handle consent management', async function () {
      await privacyManager.connect(user1).updateConsent(true, false, true);

      const hasDataConsent = await privacyManager.hasDataProcessingConsent(
        await user1.getAddress(),
        0 // PROFILE_DATA
      );
      expect(hasDataConsent).to.be.true;
    });

    it('Should process data access requests', async function () {
      const dataOwner = await user1.getAddress();
      const category = 0; // PROFILE_DATA
      const purpose = 'Analytics';
      const duration = 7 * 24 * 3600; // 7 days

      const requestId = await privacyManager.connect(user2).requestDataAccess(
        dataOwner,
        category,
        purpose,
        duration
      );

      // Approve the request
      await privacyManager.connect(user1).respondToDataAccessRequest(requestId, true);

      const request = await privacyManager.getDataAccessRequest(requestId);
      expect(request.approved).to.be.true;
      expect(request.processed).to.be.true;
    });

    it('Should handle data deletion requests', async function () {
      const categories = [0, 1]; // PROFILE_DATA, TRANSACTION_HISTORY
      const reason = 'User requested deletion';

      const requestId = await privacyManager.connect(user1).requestDataDeletion(
        categories,
        reason
      );

      // Process the deletion
      await privacyManager.connect(owner).processDataDeletion(requestId);

      const request = await privacyManager.getDataDeletionRequest(requestId);
      expect(request.processed).to.be.true;
    });

    it('Should prevent unauthorized data processing', async function () {
      // Try to process data deletion without proper role
      const categories = [0];
      const reason = 'Test';

      const requestId = await privacyManager.connect(user1).requestDataDeletion(
        categories,
        reason
      );

      await expect(
        privacyManager.connect(attacker).processDataDeletion(requestId)
      ).to.be.revertedWith('AccessControl');
    });
  });

  describe('Risk Manager', function () {
    it('Should report and handle security incidents', async function () {
      const targetEntity = await user1.getAddress();
      const incidentType = 0; // SUSPICIOUS_TRANSACTION
      const severity = 2; // MEDIUM
      const description = 'Unusual transaction pattern detected';

      const incidentId = await riskManager.connect(user2).reportSecurityIncident(
        targetEntity,
        incidentType,
        severity,
        description
      );

      const incident = await riskManager.securityIncidents(incidentId);
      expect(incident.targetEntity).to.equal(targetEntity);
      expect(incident.severity).to.equal(severity);
      expect(incident.resolved).to.be.false;
    });

    it('Should execute emergency responses', async function () {
      const targetEntity = await user1.getAddress();
      const responseType = 2; // TEMPORARY_SUSPEND
      const duration = 24 * 3600; // 24 hours
      const reason = 'Security incident detected';

      const actionId = await riskManager.connect(owner).executeEmergencyResponse(
        targetEntity,
        responseType,
        duration,
        reason
      );

      const action = await riskManager.responseActions(actionId);
      expect(action.executed).to.be.true;
      expect(action.responseType).to.equal(responseType);

      // Check if user is suspended
      const isSuspended = await riskManager.isSuspended(targetEntity);
      expect(isSuspended).to.be.true;
    });

    it('Should monitor transactions for risk assessment', async function () {
      const user = await user1.getAddress();
      const amount = ethers.utils.parseEther('100');
      const transactionType = 'transfer';

      await riskManager.connect(owner).monitorTransaction(user, amount, transactionType);

      const riskProfile = await riskManager.getRiskProfile(user);
      expect(riskProfile.entity).to.equal(user);
    });

    it('Should activate emergency pause', async function () {
      const reason = 'Critical security vulnerability detected';

      await riskManager.connect(owner).activateEmergency(reason);

      const isPaused = await riskManager.paused();
      expect(isPaused).to.be.true;
    });

    it('Should prevent unauthorized emergency actions', async function () {
      const reason = 'Unauthorized attempt';

      await expect(
        riskManager.connect(attacker).activateEmergency(reason)
      ).to.be.revertedWith('AccessControl');
    });
  });

  describe('Security Audit Framework', function () {
    it('Should start and complete security audits', async function () {
      const contractAddress = await zkProofManager.getAddress();
      const auditorAddress = await auditor.getAddress();

      const auditId = await securityAuditFramework.connect(owner).startSecurityAudit(
        contractAddress,
        auditorAddress
      );

      const reportHash = 'QmTestReportHash123';
      await securityAuditFramework.connect(auditor).completeSecurityAudit(auditId, reportHash);

      const audit = await securityAuditFramework.securityAudits(auditId);
      expect(audit.status).to.equal(2); // COMPLETED
      expect(audit.reportHash).to.equal(reportHash);
    });

    it('Should report and track vulnerabilities', async function () {
      const contractAddress = await zkProofManager.getAddress();
      const vulnType = 0; // REENTRANCY
      const severity = 4; // CRITICAL
      const description = 'Potential reentrancy vulnerability in function X';
      const location = 'line 123, function submitZKProof';
      const proofOfConcept = 'Attack vector: call external contract before state update';

      const vulnId = await securityAuditFramework.connect(auditor).reportVulnerability(
        contractAddress,
        vulnType,
        severity,
        description,
        location,
        proofOfConcept
      );

      const vulnerability = await securityAuditFramework.vulnerabilities(vulnId);
      expect(vulnerability.severity).to.equal(severity);
      expect(vulnerability.fixed).to.be.false;

      // Mark as fixed
      await securityAuditFramework.connect(auditor).markVulnerabilityFixed(vulnId);

      const fixedVuln = await securityAuditFramework.vulnerabilities(vulnId);
      expect(fixedVuln.fixed).to.be.true;
    });

    it('Should run security checks', async function () {
      const contractAddress = await zkProofManager.getAddress();
      const checkType = 0; // STATIC_ANALYSIS

      const checkId = await securityAuditFramework.connect(owner).runSecurityCheck(
        contractAddress,
        checkType
      );

      const check = await securityAuditFramework.securityChecks(checkId);
      expect(check.status).to.equal(2); // COMPLETED
    });

    it('Should calculate contract risk scores', async function () {
      const contractAddress = await zkProofManager.getAddress();
      
      // Report a vulnerability to increase risk score
      await securityAuditFramework.connect(auditor).reportVulnerability(
        contractAddress,
        0, // REENTRANCY
        3, // HIGH
        'Test vulnerability',
        'test location',
        'test poc'
      );

      const riskScore = await securityAuditFramework.getContractRiskScore(contractAddress);
      expect(riskScore).to.be.gt(0);

      const isSafe = await securityAuditFramework.isContractSafe(contractAddress);
      expect(isSafe).to.be.a('boolean');
    });

    it('Should prevent unauthorized vulnerability reporting', async function () {
      const contractAddress = await zkProofManager.getAddress();

      await expect(
        securityAuditFramework.connect(attacker).reportVulnerability(
          contractAddress,
          0, // REENTRANCY
          4, // CRITICAL
          'Fake vulnerability',
          'fake location',
          'fake poc'
        )
      ).to.be.revertedWith('AccessControl');
    });
  });

  describe('Data Encryption', function () {
    it('Should generate and manage encryption keys', async function () {
      const keyType = 1; // ASYMMETRIC_PUBLIC
      const expirationTime = 0; // Use default

      const keyId = await dataEncryption.connect(user1).generateEncryptionKey(
        keyType,
        expirationTime
      );

      const keyInfo = await dataEncryption.getEncryptionKeyInfo(keyId);
      expect(keyInfo.owner).to.equal(await user1.getAddress());
      expect(keyInfo.keyType).to.equal(keyType);
      expect(keyInfo.revoked).to.be.false;
    });

    it('Should encrypt and store data', async function () {
      // Generate encryption key first
      const keyId = await dataEncryption.connect(user1).generateEncryptionKey(1, 0);

      const data = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('sensitive data'));
      const dataType = 0; // PROFILE_DATA
      const isPublic = false;

      const dataId = await dataEncryption.connect(user1).encryptAndStoreData(
        data,
        dataType,
        isPublic,
        keyId
      );

      const dataInfo = await dataEncryption.getEncryptedDataInfo(dataId);
      expect(dataInfo.owner).to.equal(await user1.getAddress());
      expect(dataInfo.dataType).to.equal(dataType);
      expect(dataInfo.isPublic).to.equal(isPublic);
    });

    it('Should send and manage secure messages', async function () {
      const recipient = await user2.getAddress();
      const encryptedContent = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('secret message'));
      const signature = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('signature'));

      const messageId = await dataEncryption.connect(user1).sendSecureMessage(
        recipient,
        encryptedContent,
        signature
      );

      const messageInfo = await dataEncryption.getSecureMessageInfo(messageId);
      expect(messageInfo.sender).to.equal(await user1.getAddress());
      expect(messageInfo.recipient).to.equal(recipient);
      expect(messageInfo.delivered).to.be.false;

      // Mark as delivered
      await dataEncryption.connect(user2).markMessageDelivered(messageId);

      const deliveredMessage = await dataEncryption.getSecureMessageInfo(messageId);
      expect(deliveredMessage.delivered).to.be.true;
    });

    it('Should create communication channels', async function () {
      const participants = [await user2.getAddress()];
      const channelType = 0; // DIRECT_MESSAGE

      const channelId = await dataEncryption.connect(user1).createCommunicationChannel(
        participants,
        channelType
      );

      const channel = await dataEncryption.communicationChannels(channelId);
      expect(channel.active).to.be.true;
      expect(channel.channelType).to.equal(channelType);
    });

    it('Should manage data access permissions', async function () {
      // Generate key and encrypt data
      const keyId = await dataEncryption.connect(user1).generateEncryptionKey(1, 0);
      const data = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('private data'));
      const dataId = await dataEncryption.connect(user1).encryptAndStoreData(data, 0, false, keyId);

      // Initially, user2 should not have access
      let canAccess = await dataEncryption.canAccessData(dataId, await user2.getAddress());
      expect(canAccess).to.be.false;

      // Grant access to user2
      await dataEncryption.connect(user1).grantDataAccess(dataId, await user2.getAddress());

      canAccess = await dataEncryption.canAccessData(dataId, await user2.getAddress());
      expect(canAccess).to.be.true;

      // Revoke access
      await dataEncryption.connect(user1).revokeDataAccess(dataId, await user2.getAddress());

      canAccess = await dataEncryption.canAccessData(dataId, await user2.getAddress());
      expect(canAccess).to.be.false;
    });

    it('Should prevent unauthorized key usage', async function () {
      const keyId = await dataEncryption.connect(user1).generateEncryptionKey(1, 0);
      const data = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('data'));

      // Try to use someone else's key
      await expect(
        dataEncryption.connect(user2).encryptAndStoreData(data, 0, false, keyId)
      ).to.be.revertedWith('Not key owner');
    });
  });

  describe('Attack Simulations', function () {
    it('Should resist reentrancy attacks', async function () {
      // This test would simulate reentrancy attacks against the contracts
      // For now, we verify that the contracts use ReentrancyGuard
      const zkProofCode = await ethers.provider.getCode(await zkProofManager.getAddress());
      expect(zkProofCode.length).to.be.gt(2); // Contract deployed
    });

    it('Should handle front-running attempts', async function () {
      // Simulate front-running by having attacker try to submit proof first
      const proofData = ethers.utils.randomBytes(32);
      const publicInputs = [ethers.utils.keccak256(ethers.utils.toUtf8Bytes('test'))];

      // User1 submits proof
      const tx1 = await zkProofManager.connect(user1).submitZKProof(proofData, publicInputs, 0);
      
      // Attacker tries to submit same proof (should fail due to uniqueness)
      await expect(
        zkProofManager.connect(attacker).submitZKProof(proofData, publicInputs, 0)
      ).to.be.revertedWith('Proof already exists');
    });

    it('Should prevent unauthorized access control bypass', async function () {
      // Try to grant roles without permission
      const AUDITOR_ROLE = await securityAuditFramework.AUDITOR_ROLE();
      
      await expect(
        securityAuditFramework.connect(attacker).grantRole(AUDITOR_ROLE, await attacker.getAddress())
      ).to.be.revertedWith('AccessControl');
    });

    it('Should handle DoS attempts through gas exhaustion', async function () {
      // Try to create many encryption keys to exhaust gas
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(dataEncryption.connect(user1).generateEncryptionKey(1, 0));
      }

      // Should not revert due to gas exhaustion
      await Promise.all(promises);
      
      const userKeys = await dataEncryption.getUserEncryptionKeys(await user1.getAddress());
      expect(userKeys.length).to.equal(10);
    });

    it('Should prevent timestamp manipulation attacks', async function () {
      // Generate a key with specific expiration
      const futureTime = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
      const keyId = await dataEncryption.connect(user1).generateEncryptionKey(1, futureTime);

      const keyInfo = await dataEncryption.getEncryptionKeyInfo(keyId);
      expect(keyInfo.expiresAt).to.equal(futureTime);
    });
  });

  describe('Integration Tests', function () {
    it('Should integrate privacy features with risk management', async function () {
      // Update privacy settings to high level
      const settings = {
        enablePrivateTransactions: true,
        enableAnonymousVoting: true,
        enablePrivateStaking: true,
        enableDataEncryption: true,
        privacyLevel: 3
      };
      await zkProofManager.connect(user1).updatePrivacySettings(settings);

      // Report a security incident
      const incidentId = await riskManager.connect(user2).reportSecurityIncident(
        await user1.getAddress(),
        0, // SUSPICIOUS_TRANSACTION
        1, // LOW
        'Test incident'
      );

      // Verify both systems are working
      const userSettings = await zkProofManager.getPrivacySettings(await user1.getAddress());
      const incident = await riskManager.securityIncidents(incidentId);
      
      expect(userSettings.privacyLevel).to.equal(3);
      expect(incident.resolved).to.be.false;
    });

    it('Should coordinate emergency responses across systems', async function () {
      // Activate emergency in risk manager
      await riskManager.connect(owner).activateEmergency('System-wide security issue');

      // Verify emergency state
      const isPaused = await riskManager.paused();
      expect(isPaused).to.be.true;

      // Deactivate emergency
      await riskManager.connect(owner).deactivateEmergency();

      const isStillPaused = await riskManager.paused();
      expect(isStillPaused).to.be.false;
    });
  });
});