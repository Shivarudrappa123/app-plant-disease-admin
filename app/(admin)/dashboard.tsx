import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, Alert, ActivityIndicator, Image } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';

interface ShopOwner {
  name: string;
  email: string;
  phone: string;
  shopName: string;
  address: string;
}

interface Order {
  _id: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  customerName: string;
  items: {
    product: {
      name: string;
      price: number;
    };
    quantity: number;
  }[];
}

const API_BASE_URL = 'http://192.168.170.135:5000';

export default function DashboardScreen() {
  const [profileData, setProfileData] = useState<ShopOwner>({
    name: '',
    email: '',
    phone: '',
    shopName: '',
    address: '',
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [isSettingsVisible, setIsSettingsVisible] = useState(false);

  useEffect(() => {
    fetchProfile();
    fetchOrders();
  }, []);

  const fetchProfile = async () => {
    try {
      setIsFetching(true);
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        router.replace('/(auth)/login');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/shop-owners/profile`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setProfileData({
          name: data.shopOwner?.name || '',
          email: data.shopOwner?.email || '',
          phone: data.shopOwner?.phone || '',
          shopName: data.shopOwner?.shopName || '',
          address: data.shopOwner?.address || ''
        });
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch profile');
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to fetch profile data');
    } finally {
      setIsFetching(false);
    }
  };

  const fetchOrders = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        router.replace('/(auth)/login');
        return;
      }

      const formattedToken = token.trim().startsWith('Bearer ') ? token.trim() : `Bearer ${token.trim()}`;
      
      const response = await fetch(`${API_BASE_URL}/api/orders/shop`, {
        headers: {
          'Authorization': formattedToken,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        if (response.status === 401) {
          await AsyncStorage.removeItem('token');
          await AsyncStorage.removeItem('userData');
          router.replace('/(auth)/login');
          return;
        }
        throw new Error(errorData.message || 'Failed to fetch orders');
      }

      const data = await response.json();
      setOrders(data);
    } catch (error) {
      console.error('Error fetching orders:', error);
      Alert.alert('Error', 'Failed to fetch orders data');
    }
  };

  // Calculate dashboard statistics
  const totalOrders = orders.length;
  const totalRevenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
  const uniqueCustomers = new Set(orders.map(order => order.customerName)).size;
  const totalProducts = orders.reduce((sum, order) => 
    sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0
  );

  // Get recent orders (last 5)
  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const handleUpdate = async () => {
    try {
      setIsLoading(true);
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        router.replace('/(auth)/login');
        return;
      }

      const updateData = {
        name: profileData.name,
        email: profileData.email,
        phone: profileData.phone,
        shopName: profileData.shopName,
        address: profileData.address
      };

      const response = await fetch(`${API_BASE_URL}/api/shop-owners/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(updateData)
      });

      if (response.ok) {
        Alert.alert('Success', 'Profile updated successfully');
        setIsEditing(false);
        fetchProfile();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await AsyncStorage.removeItem('token');
      router.replace('/(auth)/login');
    } catch (error) {
      console.error('Error during logout:', error);
    }
  };

  const handleInputChange = (field: keyof ShopOwner, value: string) => {
    setProfileData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const pickImage = async () => {
    try {
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant permission to access your photos');
        return;
      }

      // Use the correct MediaTypeOptions enum
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 1,
      });

      if (!result.canceled) {
        // Handle the selected image
        const selectedImage = result.assets[0];
        // You can now use selectedImage.uri for your product image
        console.log('Selected image:', selectedImage.uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const handleAddProduct = async (productData: any) => {
    try {
      setIsLoading(true);
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        router.replace('/(auth)/login');
        return;
      }

      const formattedToken = token.trim().startsWith('Bearer ') ? token.trim() : `Bearer ${token.trim()}`;

      // Create FormData for multipart/form-data
      const formData = new FormData();
      formData.append('name', productData.name);
      formData.append('price', productData.price.toString());
      formData.append('description', productData.description);
      formData.append('category', productData.category);
      formData.append('stock', productData.stock.toString());
      
      // Append image if exists
      if (productData.image) {
        formData.append('image', {
          uri: productData.image.uri,
          type: 'image/jpeg',
          name: 'product-image.jpg'
        } as any);
      }

      const response = await fetch(`${API_BASE_URL}/api/products`, {
        method: 'POST',
        headers: {
          'Authorization': formattedToken,
          'Content-Type': 'multipart/form-data',
        },
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to add product');
      }

      const data = await response.json();
      Alert.alert('Success', 'Product added successfully');
      // Refresh products list or update UI as needed
    } catch (error) {
      console.error('Error adding product:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to add product');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Admin Dashboard</Text>
        <TouchableOpacity 
          style={styles.settingsButton} 
          onPress={() => setIsSettingsVisible(true)}
        >
          <MaterialIcons name="settings" size={24} color="#4CAF50" />
        </TouchableOpacity>
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <MaterialIcons name="shopping-cart" size={32} color="#4CAF50" />
          <Text style={styles.statNumber}>{totalOrders}</Text>
          <Text style={styles.statLabel}>Total Orders</Text>
        </View>

        <View style={styles.statCard}>
          <MaterialIcons name="inventory" size={32} color="#4CAF50" />
          <Text style={styles.statNumber}>{totalProducts}</Text>
          <Text style={styles.statLabel}>Products Sold</Text>
        </View>

        <View style={styles.statCard}>
          <MaterialIcons name="currency-rupee" size={32} color="#4CAF50" />
          <Text style={styles.statNumber}>₹{totalRevenue.toFixed(2)}</Text>
          <Text style={styles.statLabel}>Revenue</Text>
        </View>

        <View style={styles.statCard}>
          <MaterialIcons name="people" size={32} color="#4CAF50" />
          <Text style={styles.statNumber}>{uniqueCustomers}</Text>
          <Text style={styles.statLabel}>Customers</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Orders</Text>
        {recentOrders.map((order) => (
          <View key={order._id} style={styles.orderCard}>
            <View style={styles.orderHeader}>
              <Text style={styles.orderId}>Order #{order._id.slice(-6)}</Text>
              <Text style={[
                styles.orderStatus,
                { color: getStatusColor(order.status) }
              ]}>
                {order.status.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.orderDate}>
              {new Date(order.createdAt).toLocaleDateString()} {new Date(order.createdAt).toLocaleTimeString()}
            </Text>
            <Text style={styles.orderAmount}>₹{order.totalAmount.toFixed(2)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsContainer}>
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => router.push('/products')}
          >
            <MaterialIcons name="add" size={24} color="#fff" />
            <Text style={styles.actionText}>Add Product</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => router.push('/orders')}
          >
            <MaterialIcons name="list" size={24} color="#fff" />
            <Text style={styles.actionText}>View Orders</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Settings Modal */}
      <Modal
        visible={isSettingsVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setIsSettingsVisible(false);
          setIsEditing(false);
        }}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Profile Settings</Text>
              <TouchableOpacity onPress={() => {
                setIsSettingsVisible(false);
                setIsEditing(false);
              }}>
                <MaterialIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            {isFetching ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#4CAF50" />
                <Text style={styles.loadingText}>Loading profile...</Text>
              </View>
            ) : (
              <View style={styles.profileDetails}>
                <View style={styles.profileItem}>
                  <Text style={styles.profileLabel}>Name</Text>
                  {isEditing ? (
                    <TextInput
                      style={styles.input}
                      value={profileData.name}
                      onChangeText={(text) => handleInputChange('name', text)}
                    />
                  ) : (
                    <Text style={styles.profileValue}>{profileData.name}</Text>
                  )}
                </View>
                <View style={styles.profileItem}>
                  <Text style={styles.profileLabel}>Email</Text>
                  {isEditing ? (
                    <TextInput
                      style={styles.input}
                      value={profileData.email}
                      onChangeText={(text) => handleInputChange('email', text)}
                      keyboardType="email-address"
                    />
                  ) : (
                    <Text style={styles.profileValue}>{profileData.email}</Text>
                  )}
                </View>
                <View style={styles.profileItem}>
                  <Text style={styles.profileLabel}>Phone</Text>
                  {isEditing ? (
                    <TextInput
                      style={styles.input}
                      value={profileData.phone}
                      onChangeText={(text) => handleInputChange('phone', text)}
                      keyboardType="phone-pad"
                    />
                  ) : (
                    <Text style={styles.profileValue}>{profileData.phone}</Text>
                  )}
                </View>
                <View style={styles.profileItem}>
                  <Text style={styles.profileLabel}>Shop Name</Text>
                  {isEditing ? (
                    <TextInput
                      style={styles.input}
                      value={profileData.shopName}
                      onChangeText={(text) => handleInputChange('shopName', text)}
                    />
                  ) : (
                    <Text style={styles.profileValue}>{profileData.shopName}</Text>
                  )}
                </View>
                <View style={styles.profileItem}>
                  <Text style={styles.profileLabel}>Address</Text>
                  {isEditing ? (
                    <TextInput
                      style={styles.input}
                      value={profileData.address}
                      onChangeText={(text) => handleInputChange('address', text)}
                      multiline
                    />
                  ) : (
                    <Text style={styles.profileValue}>{profileData.address}</Text>
                  )}
                </View>

                <View style={styles.buttonContainer}>
                  {isEditing ? (
                    <>
                      <TouchableOpacity 
                        style={[styles.button, styles.saveButton, isLoading && styles.buttonDisabled]}
                        onPress={handleUpdate}
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <ActivityIndicator color="white" />
                        ) : (
                          <Text style={styles.buttonText}>Save Changes</Text>
                        )}
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.button, styles.cancelButton]}
                        onPress={() => {
                          setIsEditing(false);
                          fetchProfile();
                        }}
                      >
                        <Text style={styles.buttonText}>Cancel</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <TouchableOpacity 
                      style={[styles.button, styles.editButton]}
                      onPress={() => setIsEditing(true)}
                    >
                      <Text style={styles.buttonText}>Edit Profile</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            <TouchableOpacity 
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <MaterialIcons name="logout" size={20} color="#fff" />
              <Text style={styles.logoutButtonText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'pending':
      return '#FFA500';
    case 'processing':
      return '#4169E1';
    case 'completed':
      return '#32CD32';
    case 'cancelled':
      return '#FF0000';
    default:
      return '#000000';
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  settingsButton: {
    padding: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 20,
    justifyContent: 'space-between',
  },
  statCard: {
    width: '48%',
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    marginBottom: 15,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
  },
  section: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  orderCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  orderId: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  orderStatus: {
    fontSize: 14,
    color: '#FFA000',
  },
  orderDate: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  orderAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  actionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 10,
    marginHorizontal: 5,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  actionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  // Modal Styles
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  profileDetails: {
    marginBottom: 20,
  },
  profileItem: {
    marginBottom: 15,
  },
  profileLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  profileValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  logoutButton: {
    backgroundColor: '#FF5252',
    padding: 15,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#fff',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  button: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  editButton: {
    backgroundColor: '#4CAF50',
  },
  saveButton: {
    backgroundColor: '#4CAF50',
  },
  cancelButton: {
    backgroundColor: '#FF5252',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
}); 