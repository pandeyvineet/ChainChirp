// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title SecurityUtils
 * @dev Utility library for input validation and sanitization
 */
library SecurityUtils {
    // Maximum allowed string lengths
    uint256 public constant MAX_STRING_LENGTH = 1000;
    uint256 public constant MAX_CONTENT_HASH_LENGTH = 100;
    uint256 public constant MAX_USERNAME_LENGTH = 50;
    uint256 public constant MAX_BIO_LENGTH = 500;
    uint256 public constant MAX_URL_LENGTH = 200;
    
    // Minimum values
    uint256 public constant MIN_STAKE_AMOUNT = 1e15; // 0.001 tokens
    uint256 public constant MIN_PRICE = 1e12; // 0.000001 tokens
    
    // Maximum values
    uint256 public constant MAX_ROYALTY_PERCENTAGE = 5000; // 50%
    uint256 public constant MAX_STAKE_DURATION = 365 days;
    uint256 public constant MAX_ARRAY_LENGTH = 100;

    error InvalidStringLength(uint256 actual, uint256 max);
    error InvalidAddress(address addr);
    error InvalidAmount(uint256 amount, uint256 min, uint256 max);
    error InvalidPercentage(uint256 percentage, uint256 max);
    error InvalidArrayLength(uint256 length, uint256 max);
    error InvalidTimestamp(uint256 timestamp);
    error ContainsInvalidCharacters(string input);
    error EmptyInput();

    /**
     * @dev Validate string length
     */
    function validateStringLength(string memory str, uint256 maxLength) internal pure {
        uint256 length = bytes(str).length;
        if (length == 0) revert EmptyInput();
        if (length > maxLength) revert InvalidStringLength(length, maxLength);
    }

    /**
     * @dev Validate content hash format
     */
    function validateContentHash(string memory contentHash) internal pure {
        validateStringLength(contentHash, MAX_CONTENT_HASH_LENGTH);
        
        bytes memory hashBytes = bytes(contentHash);
        // Check if it starts with "Qm" (IPFS hash) or "0x" (other hash)
        if (hashBytes.length < 2) revert ContainsInvalidCharacters(contentHash);
        
        bool isIPFS = hashBytes[0] == 'Q' && hashBytes[1] == 'm';
        bool isHex = hashBytes[0] == '0' && hashBytes[1] == 'x';
        
        if (!isIPFS && !isHex) revert ContainsInvalidCharacters(contentHash);
    }

    /**
     * @dev Validate address is not zero
     */
    function validateAddress(address addr) internal pure {
        if (addr == address(0)) revert InvalidAddress(addr);
    }

    /**
     * @dev Validate amount is within range
     */
    function validateAmount(uint256 amount, uint256 min, uint256 max) internal pure {
        if (amount < min || amount > max) revert InvalidAmount(amount, min, max);
    }

    /**
     * @dev Validate percentage (in basis points, max 10000 = 100%)
     */
    function validatePercentage(uint256 percentage, uint256 maxPercentage) internal pure {
        if (percentage > maxPercentage) revert InvalidPercentage(percentage, maxPercentage);
    }

    /**
     * @dev Validate array length
     */
    function validateArrayLength(uint256 length) internal pure {
        if (length > MAX_ARRAY_LENGTH) revert InvalidArrayLength(length, MAX_ARRAY_LENGTH);
    }

    /**
     * @dev Validate timestamp is not in the future
     */
    function validateTimestamp(uint256 timestamp) internal view {
        if (timestamp > block.timestamp) revert InvalidTimestamp(timestamp);
    }

    /**
     * @dev Sanitize string by removing control characters
     */
    function sanitizeString(string memory input) internal pure returns (string memory) {
        bytes memory inputBytes = bytes(input);
        bytes memory sanitized = new bytes(inputBytes.length);
        uint256 sanitizedLength = 0;
        
        for (uint256 i = 0; i < inputBytes.length; i++) {
            bytes1 char = inputBytes[i];
            // Allow printable ASCII characters (32-126) and some extended characters
            if (uint8(char) >= 32 && uint8(char) <= 126) {
                sanitized[sanitizedLength] = char;
                sanitizedLength++;
            }
        }
        
        // Resize the array to actual length
        bytes memory result = new bytes(sanitizedLength);
        for (uint256 i = 0; i < sanitizedLength; i++) {
            result[i] = sanitized[i];
        }
        
        return string(result);
    }

    /**
     * @dev Check if string contains only alphanumeric characters and allowed symbols
     */
    function isValidUsername(string memory username) internal pure returns (bool) {
        bytes memory usernameBytes = bytes(username);
        
        for (uint256 i = 0; i < usernameBytes.length; i++) {
            bytes1 char = usernameBytes[i];
            uint8 charCode = uint8(char);
            
            // Allow a-z, A-Z, 0-9, underscore, hyphen
            bool isAlphaNumeric = (charCode >= 48 && charCode <= 57) || // 0-9
                                 (charCode >= 65 && charCode <= 90) || // A-Z
                                 (charCode >= 97 && charCode <= 122); // a-z
            bool isAllowedSymbol = charCode == 95 || charCode == 45; // _ or -
            
            if (!isAlphaNumeric && !isAllowedSymbol) {
                return false;
            }
        }
        
        return true;
    }

    /**
     * @dev Validate URL format (basic validation)
     */
    function validateURL(string memory url) internal pure {
        validateStringLength(url, MAX_URL_LENGTH);
        
        bytes memory urlBytes = bytes(url);
        // Check if it starts with http:// or https://
        if (urlBytes.length < 7) revert ContainsInvalidCharacters(url);
        
        bool isHTTP = urlBytes[0] == 'h' && urlBytes[1] == 't' && urlBytes[2] == 't' && urlBytes[3] == 'p';
        if (!isHTTP) revert ContainsInvalidCharacters(url);
    }
}