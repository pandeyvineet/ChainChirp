import React, { useState, useEffect } from 'react';
import { OnboardingStep } from '../../types/onboarding';

interface ProfileCreationStepProps {
  step: OnboardingStep;
  onValidationDataChange: (data: any) => void;
  validationData?: any;
}

export const ProfileCreationStep: React.FC<ProfileCreationStepProps> = ({
  step,
  onValidationDataChange,
  validationData
}) => {
  const [formData, setFormData] = useState({
    username: '',
    displayName: '',
    bio: '',
    avatar: null as File | null
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    const isValid = validateForm();
    onValidationDataChange({
      profileComplete: isValid,
      profileData: formData
    });
  }, [formData, onValidationDataChange]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.username.trim()) {
      newErrors.username = 'Username is required';
    } else if (formData.username.length < 3) {
      newErrors.username = 'Username must be at least 3 characters';
    } else if (!/^[a-zA-Z0-9_]+$/.test(formData.username)) {
      newErrors.username = 'Username can only contain letters, numbers, and underscores';
    }

    if (!formData.displayName.trim()) {
      newErrors.displayName = 'Display name is required';
    }

    if (!formData.bio.trim()) {
      newErrors.bio = 'Bio is required';
    } else if (formData.bio.length > 160) {
      newErrors.bio = 'Bio must be 160 characters or less';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0 && usernameAvailable === true;
  };

  const checkUsernameAvailability = async (username: string) => {
    if (username.length < 3) {
      setUsernameAvailable(null);
      return;
    }

    setIsCheckingUsername(true);
    try {
      // Simulate API call to check username availability
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // For demo purposes, make usernames starting with 'test' unavailable
      const available = !username.toLowerCase().startsWith('test');
      setUsernameAvailable(available);
    } catch (error) {
      console.error('Error checking username:', error);
      setUsernameAvailable(null);
    } finally {
      setIsCheckingUsername(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    if (field === 'username') {
      setUsernameAvailable(null);
      // Debounce username check
      const timeoutId = setTimeout(() => {
        checkUsernameAvailability(value);
      }, 500);
      
      return () => clearTimeout(timeoutId);
    }
  };

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        setErrors(prev => ({ ...prev, avatar: 'Avatar must be less than 5MB' }));
        return;
      }
      
      // Validate file type
      if (!file.type.startsWith('image/')) {
        setErrors(prev => ({ ...prev, avatar: 'Avatar must be an image file' }));
        return;
      }
      
      setFormData(prev => ({ ...prev, avatar: file }));
      setErrors(prev => ({ ...prev, avatar: '' }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Creation Form */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Your Profile</h3>
        
        <div className="space-y-4">
          {/* Avatar Upload */}
          <div className="flex items-center space-x-4">
            <div className="w-20 h-20 bg-gray-200 rounded-full flex items-center justify-center overflow-hidden">
              {formData.avatar ? (
                <img
                  src={URL.createObjectURL(formData.avatar)}
                  alt="Avatar preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              )}
            </div>
            <div>
              <label className="block">
                <span className="sr-only">Choose avatar</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
              </label>
              <p className="text-xs text-gray-500 mt-1">PNG, JPG up to 5MB</p>
              {errors.avatar && (
                <p className="text-xs text-red-600 mt-1">{errors.avatar}</p>
              )}
            </div>
          </div>

          {/* Username */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Username *
            </label>
            <div className="relative">
              <input
                type="text"
                value={formData.username}
                onChange={(e) => handleInputChange('username', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  errors.username ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="Enter your username"
              />
              {isCheckingUsername && (
                <div className="absolute right-3 top-2.5">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                </div>
              )}
              {!isCheckingUsername && usernameAvailable !== null && (
                <div className="absolute right-3 top-2.5">
                  {usernameAvailable ? (
                    <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                </div>
              )}
            </div>
            {errors.username && (
              <p className="text-xs text-red-600 mt-1">{errors.username}</p>
            )}
            {usernameAvailable === false && (
              <p className="text-xs text-red-600 mt-1">Username is not available</p>
            )}
            {usernameAvailable === true && (
              <p className="text-xs text-green-600 mt-1">Username is available!</p>
            )}
          </div>

          {/* Display Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Display Name *
            </label>
            <input
              type="text"
              value={formData.displayName}
              onChange={(e) => handleInputChange('displayName', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                errors.displayName ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="Enter your display name"
            />
            {errors.displayName && (
              <p className="text-xs text-red-600 mt-1">{errors.displayName}</p>
            )}
          </div>

          {/* Bio */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Bio *
            </label>
            <textarea
              value={formData.bio}
              onChange={(e) => handleInputChange('bio', e.target.value)}
              rows={3}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none ${
                errors.bio ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="Tell us about yourself..."
            />
            <div className="flex justify-between items-center mt-1">
              {errors.bio ? (
                <p className="text-xs text-red-600">{errors.bio}</p>
              ) : (
                <div></div>
              )}
              <p className={`text-xs ${
                formData.bio.length > 160 ? 'text-red-600' : 'text-gray-500'
              }`}>
                {formData.bio.length}/160
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Tips */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-medium text-blue-900 mb-2">💡 Profile Tips</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• Choose a unique username that represents you</li>
          <li>• Use a clear profile picture to help others recognize you</li>
          <li>• Write a bio that shows your interests and personality</li>
          <li>• Your profile helps build trust in the community</li>
        </ul>
      </div>

      {/* Privacy Notice */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-2">🔒 Privacy & Control</h4>
        <p className="text-sm text-gray-700">
          Your profile information is stored securely and you maintain full control over your data. 
          You can update or delete your profile at any time from your account settings.
        </p>
      </div>
    </div>
  );
};