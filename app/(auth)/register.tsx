import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Image, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { FormInput } from '../../components/FormInput';
import { ShopOwner } from '../../types/auth';

export default function RegisterScreen() {
  const [shopOwner, setShopOwner] = useState<ShopOwner>({
    name: '',
    email: '',
    phone: '',
    shopName: '',
    address: '',
    password: '',
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Partial<ShopOwner & { confirmPassword: string }>>({});
  const [isLoading, setIsLoading] = useState(false);

  const validateForm = () => {
    const newErrors: Partial<ShopOwner & { confirmPassword: string }> = {};

    if (!shopOwner.name) newErrors.name = 'Name is required';
    if (!shopOwner.email) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(shopOwner.email)) {
      newErrors.email = 'Email is invalid';
    }
    if (!shopOwner.phone) newErrors.phone = 'Phone number is required';
    if (!shopOwner.shopName) newErrors.shopName = 'Shop name is required';
    if (!shopOwner.address) newErrors.address = 'Address is required';
    if (!shopOwner.password) {
      newErrors.password = 'Password is required';
    } else if (shopOwner.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }
    if (shopOwner.password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRegister = async () => {
    if (!validateForm()) return;
    setIsLoading(true);

    try {
      const response = await fetch('http://192.168.170.135:5000/api/shop-owners/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(shopOwner),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed');
      }

      Alert.alert('Success', 'Registration successful! Please login.');
      router.replace('/(auth)/login');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to register. Please try again.';
      Alert.alert('Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Image
          source={require('../../assets/logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Register as a shop owner</Text>
      </View>

      <View style={styles.formContainer}>
        <FormInput
          label="Full Name"
          value={shopOwner.name}
          onChangeText={(text) => setShopOwner({ ...shopOwner, name: text })}
          placeholder="Enter your full name"
          error={errors.name}
        />

        <FormInput
          label="Email"
          value={shopOwner.email}
          onChangeText={(text) => setShopOwner({ ...shopOwner, email: text })}
          placeholder="Enter your email"
          keyboardType="email-address"
          error={errors.email}
        />

        <FormInput
          label="Phone Number"
          value={shopOwner.phone}
          onChangeText={(text) => setShopOwner({ ...shopOwner, phone: text })}
          placeholder="Enter your phone number"
          keyboardType="phone-pad"
          error={errors.phone}
        />

        <FormInput
          label="Shop Name"
          value={shopOwner.shopName}
          onChangeText={(text) => setShopOwner({ ...shopOwner, shopName: text })}
          placeholder="Enter your shop name"
          error={errors.shopName}
        />

        <FormInput
          label="Address"
          value={shopOwner.address}
          onChangeText={(text) => setShopOwner({ ...shopOwner, address: text })}
          placeholder="Enter your shop address"
          error={errors.address}
        />

        <FormInput
          label="Password"
          value={shopOwner.password}
          onChangeText={(text) => setShopOwner({ ...shopOwner, password: text })}
          placeholder="Enter your password"
          secureTextEntry
          error={errors.password}
        />

        <FormInput
          label="Confirm Password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Confirm your password"
          secureTextEntry
          error={errors.confirmPassword}
        />

        <TouchableOpacity 
          style={[styles.button, isLoading && styles.buttonDisabled]} 
          onPress={handleRegister}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>
            {isLoading ? 'Creating Account...' : 'Create Account'}
          </Text>
        </TouchableOpacity>

        <View style={styles.loginContainer}>
          <Text style={styles.loginText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
            <Text style={styles.loginLink}>Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    alignItems: 'center',
    paddingTop: 40,
    paddingBottom: 30,
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 15,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  formContainer: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  button: {
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  buttonDisabled: {
    backgroundColor: '#A5D6A7',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  loginText: {
    color: '#666',
    fontSize: 14,
  },
  loginLink: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: 'bold',
  },
}); 