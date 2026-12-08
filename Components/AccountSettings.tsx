import React, { useState, useRef, useEffect } from 'react';
import { useTheme } from '../theme/ThemeContext';
import type { AppearanceMode } from '../theme/colors';
import type { ThemeColors } from '../theme/colors';

import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
} from 'react-native';

import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';

import { auth } from '../firebaseConfig';

type Props = {
  onBack: () => void;
  onEditProfile: () => void;
  onLogout: () => void;
  onScrollToSection: () => void;
  onScrollToTop: () => void;
};

export default function AccountSettings({
  onBack,
  onEditProfile,
  onLogout,
  onScrollToSection,
  onScrollToTop,
}: Props) {
  const { appearance, setAppearance, colors } = useTheme();
  const styles = createStyles(colors);

// Available display preferences
const appearanceOptions: {
  value: AppearanceMode;
  title: string;
  description: string;
  symbol: string;
}[] = [
  {
    value: 'light',
    title: 'Light Mode',
    description: 'Always use light mode',
    symbol: '☀',
  },
  {
    value: 'dark',
    title: 'Dark Mode',
    description: 'Always use dark mode',
    symbol: '☾',
  },
  {
    value: 'system',
    title: 'System Default',
    description: 'Follow your device settings',
    symbol: '◐',
  },
];
  const [activeSection, setActiveSection] = useState<
    'none' | 'password' | 'faq' | 'support'
  >('none');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);


useEffect(() => {
  const timer = setTimeout(() => {
    if (activeSection !== 'none') {
      onScrollToSection();
    } else {
      onScrollToTop();
    }
  }, 200);

  return () => clearTimeout(timer);
}, [activeSection]);
const [currentPassword, setCurrentPassword] = useState('');
const [newPassword, setNewPassword] = useState('');
const [confirmPassword, setConfirmPassword] = useState('');
const [passwordLoading, setPasswordLoading] = useState(false);
const [passwordError, setPasswordError] = useState('');

const [passwordSuccess, setPasswordSuccess] = useState('');

const handleChangePassword = async () => {
  setPasswordError('');

  if (!currentPassword || !newPassword || !confirmPassword) {
    setPasswordError('Please fill in all password fields.');
    return;
  }

  if (newPassword.length < 8) {
    setPasswordError('New password must be at least 8 characters.');
    return;
  }

  if (newPassword !== confirmPassword) {
    setPasswordError('New passwords do not match.');
    return;
  }

  const user = auth.currentUser;

  if (!user || !user.email) {
    setPasswordError('Please log in again.');
    return;
  }

  setPasswordLoading(true);

  try {
    const credential = EmailAuthProvider.credential(
      user.email,
      currentPassword
    );

    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');

    
setPasswordSuccess('Your password has been updated successfully!');

    setActiveSection('none');
  } catch (error: any) {
    if (error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential') {
      setPasswordError('Current password is incorrect.');
    } else {
      setPasswordError('Unable to update password. Please try again.');
    }
  } finally {
    setPasswordLoading(false);
  }
};

  return (
    <ScrollView
  ref={scrollRef}
  style={styles.container}
  keyboardShouldPersistTaps="handled"
>
      <Pressable onPress={onBack}>
        <Text style={styles.backText}>‹ Driver Profile</Text>
      </Pressable>

      <Text style={styles.title}>Account Settings</Text>
      <Text style={styles.subtitle}>
        Manage your account and get help
      </Text>

{passwordSuccess !== '' && (
  <Text style={{ color: colors.success, fontWeight: 'bold', marginTop: 12, marginBottom: 12 }}>
    {passwordSuccess}
  </Text>
)}

      <Text style={styles.sectionTitle}>Account & Security</Text>

      <Pressable style={styles.row} onPress={onEditProfile}>
        <Text style={styles.rowText}>Edit Profile</Text>
        <Text style={{ color: colors.secondaryText }}>›</Text>
      </Pressable>

      <Pressable
        style={styles.row}
        onPress={() => setActiveSection('password')}
      >
        <Text style={styles.rowText}>Change Password</Text>
        <Text style={{ color: colors.secondaryText }}>›</Text>
      </Pressable>

      {/* Appearance preferences */}
<Text
  style={[
    styles.sectionTitle,
    { color: colors.text },
  ]}
>
  Appearance
</Text>

<Text
  style={{
    color: colors.secondaryText,
    marginBottom: 14,
    fontSize: 14,
  }}
>
  Choose how DriveWise looks on your device.
</Text>

{appearanceOptions.map((option) => {
  const selected = appearance === option.value;

  return (
    <Pressable
      key={option.value}
      onPress={() => setAppearance(option.value)}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[
        styles.appearanceOption,
        {
          backgroundColor: selected
            ? colors.backButtonBackground
            : colors.card,
          borderColor: selected
            ? colors.accent
            : colors.border,
          borderWidth: selected ? 2 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.appearanceSymbol,
          { color: colors.text },
        ]}
      >
        {option.symbol}
      </Text>

      <View style={{ flex: 1 }}>
        <Text
          style={[
            styles.appearanceTitle,
            { color: colors.text },
          ]}
        >
          {option.title}
        </Text>

        <Text
          style={[
            styles.appearanceDescription,
            { color: colors.secondaryText },
          ]}
        >
          {option.description}
        </Text>
      </View>

      <Text
        style={{
          fontSize: 22,
          color: selected
            ? colors.accent
            : colors.secondaryText,
        }}
      >
        {selected ? '◉' : '○'}
      </Text>
    </Pressable>
  );
})}
      <Text style={styles.sectionTitle}>Help & Support</Text>

      <Pressable
        style={styles.row}
        onPress={() => setActiveSection('faq')}
      >
        <Text style={styles.rowText}>
          Frequently Asked Questions (FAQs)
        </Text>
        <Text style={{ color: colors.secondaryText }}>›</Text>
      </Pressable>

      <Pressable
        style={styles.row}
        onPress={() => setActiveSection('support')}
      >
        <Text style={styles.rowText}>Contact Support</Text>
        <Text style={{ color: colors.secondaryText }}>›</Text>
      </Pressable>

      <Pressable style={styles.logoutButton} onPress={onLogout}>
        <Text style={styles.logoutText}>Logout</Text>
      </Pressable>

  
{activeSection === 'password' && (
  <View style={{ marginTop: 24, padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 8 }}>
    <Text style={{ color: colors.text, fontSize: 20, fontWeight: 'bold', marginBottom: 16 }}>
      Change Password
    </Text>

    <Text style={{ color: colors.text }}>Current Password</Text>
    <TextInput
      value={currentPassword}
      onChangeText={setCurrentPassword}
      placeholder="Enter current password"
      secureTextEntry
      autoCapitalize="none"
      placeholderTextColor={colors.placeholder}
style={{
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.surface,
  color: colors.text,
  borderRadius: 8,
  padding: 12,
  marginBottom: 12,
}}
    />

    <Text style={{ color: colors.text }}>New Password</Text>
    <TextInput
      value={newPassword}
      onChangeText={setNewPassword}
      placeholder="Enter new password"
      secureTextEntry
      autoCapitalize="none"
      placeholderTextColor={colors.placeholder}
style={{
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.surface,
  color: colors.text,
  borderRadius: 8,
  padding: 12,
  marginBottom: 12,
}}
    />

    <Text style={{ color: colors.text }}>Confirm New Password</Text>
    <TextInput
      value={confirmPassword}
      onChangeText={setConfirmPassword}
      placeholder="Confirm new password"
      secureTextEntry
      autoCapitalize="none"
      placeholderTextColor={colors.placeholder}
style={{
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.surface,
  color: colors.text,
  borderRadius: 8,
  padding: 12,
  marginBottom: 12,
}}
    />

    {passwordError !== '' && (
      <Text style={{ color: colors.error, marginBottom: 12 }}>
        {passwordError}
      </Text>
    )}

    <Pressable
      onPress={handleChangePassword}
      disabled={passwordLoading}
      style={{ backgroundColor: colors.primary, padding: 14, alignItems: 'center' }}
    >
      <Text style={{ color: colors.primaryText, fontWeight: 'bold' }}>
        {passwordLoading ? 'Updating...' : 'Update Password'}
      </Text>
    </Pressable>

    <Pressable
      onPress={() => {
        setActiveSection('none');
        setPasswordError('');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }}
      style={{ padding: 14, alignItems: 'center' }}
    >
      <Text style={{ color: colors.text }}>Cancel</Text>
    </Pressable>
  </View>
)}

{activeSection === 'faq' && (
  <View
    style={{
      marginTop: 24,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
    }}
  >
    <Text style={{ color: colors.text, fontSize: 20, fontWeight: 'bold', marginBottom: 16 }}>
      Frequently Asked Questions
    </Text>

    <Text style={{ color: colors.text, fontWeight: 'bold', marginBottom: 6 }}>
      1. How can I edit my driver profile?
    </Text>
    <Text style={{ color: colors.secondaryText, marginBottom: 16 }}>
      Open Account Settings and select Edit Profile to update your display name.
    </Text>

    <Text style={{ color: colors.text, fontWeight: 'bold', marginBottom: 6 }}>
      2. How do I change my password?
    </Text>
    <Text style={{ color: colors.secondaryText, marginBottom: 16 }}>
      Select Change Password, enter your current password, and choose a new password.
    </Text>

    <Text style={{ color: colors.text, fontWeight: 'bold', marginBottom: 6 }}>
      3. Where can I view my trips?
    </Text>
    <Text style={{ color: colors.secondaryText, marginBottom: 16 }}>
      Open the Trips tab to access your trip information.
    </Text>

    <Text style={{ color: colors.text, fontWeight: 'bold', marginBottom: 6 }}>
      4. How do I log out?
    </Text>
    <Text style={{ color: colors.secondaryText, marginBottom: 16 }}>
      Select Logout from Account Settings to sign out of your account.
    </Text>

    <Pressable
      onPress={() => setActiveSection('none')}
      style={{
        backgroundColor: colors.primary,
        padding: 14,
        alignItems: 'center',
        borderRadius: 6,
      }}
    >
      <Text style={{ color: colors.primaryText, fontWeight: 'bold' }}>
        Close FAQs
      </Text>
    </Pressable>
  </View>
)}

{activeSection === 'support' && (
  <View style={{
    marginTop: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
  }}>
    <Text style={{
      color: colors.text,
      fontSize: 20,
      fontWeight: 'bold',
      marginBottom: 12,
    }}>
      Contact Support
    </Text>

    <Text style={{ color: colors.secondaryText, marginBottom: 12 }}>
      Need help with your DriveWise account?
    </Text>

    <Text style={{ color: colors.secondaryText, marginBottom: 16 }}>
      Please contact your DriveWise support team through your
      organization's official support channel.
    </Text>

    <Pressable
      onPress={() => setActiveSection('none')}
      style={{
        backgroundColor: colors.primary,
        padding: 14,
        alignItems: 'center',
        borderRadius: 6,
      }}
    >
      <Text style={{ color: colors.primaryText, fontWeight: 'bold' }}>
        Close Support
      </Text>
    </Pressable>
  </View>
)}

    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  appearanceOption: {
  flexDirection: 'row',
  alignItems: 'center',
  padding: 16,
  borderRadius: 12,
  marginBottom: 10,
  gap: 14,
},

appearanceSymbol: {
  fontSize: 26,
  width: 30,
  textAlign: 'center',
},

appearanceTitle: {
  fontSize: 15,
  fontWeight: '600',
},

appearanceDescription: {
  fontSize: 12,
  marginTop: 4,
},
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 20,
  },
  backText: {
    fontSize: 14,
    marginBottom: 20,
    color: colors.secondaryText,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: colors.secondaryText,
    marginTop: 6,
    marginBottom: 24,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 12,
  },
  row: {
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rowText: {
    fontSize: 15,
    color: colors.text,
  },
  logoutButton: {
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    alignItems: 'center',
    marginTop: 28,
  },
  logoutText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  placeholder: {
    marginTop: 20,
    color: colors.secondaryText,
  },
});
