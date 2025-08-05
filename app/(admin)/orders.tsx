import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MaterialIcons } from '@expo/vector-icons';

const API_BASE_URL = 'http://192.168.170.135:5000';

interface Order {
  _id: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: {
    product: {
      name: string;
      price: number;
      image: string | null;
    };
    quantity: number;
  }[];
  totalAmount: number;
  status: 'pending' | 'processing' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
  shopName: string;
  paymentStatus: string;
  paymentMethod: string;
}

export default function OrdersScreen() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        console.log('No token found, redirecting to login');
        router.replace('/login');
        return;
      }

      // Ensure token is properly formatted
      const formattedToken = token.trim().startsWith('Bearer ') ? token.trim() : `Bearer ${token.trim()}`;
      console.log('Using token:', formattedToken);

      const response = await fetch(`${API_BASE_URL}/api/orders/shop`, {
        method: 'GET',
        headers: {
          'Authorization': formattedToken,
          'Content-Type': 'application/json',
        },
      });

      console.log('API Response Status:', response.status);

      if (!response.ok) {
        const errorData = await response.json();
        console.error('API Error:', errorData);
        
        if (response.status === 401) {
          // Clear invalid token and redirect to login
          await AsyncStorage.removeItem('token');
          await AsyncStorage.removeItem('userData');
          router.replace('/login');
          return;
        }
        
        throw new Error(errorData.message || 'Failed to fetch orders');
      }

      const orders = await response.json();
      console.log('Orders fetched successfully:', orders.length, 'orders');

      // Transform the orders to match the expected format
      const transformedOrders = orders.map((order: any) => {
        console.log('Processing order:', order); // Debug log
        return {
          _id: order._id,
          customerName: order.user?.name || order.customer?.name || 'N/A',
          customerPhone: order.customerPhone || order.user?.phoneNumber || order.user?.phone || order.customer?.phoneNumber || order.customer?.phone || 'N/A',
          customerAddress: order.shippingAddress || 'N/A',
          items: order.items.map((item: any) => ({
            product: {
              name: item.product?.name || 'Product not found',
              price: item.price || 0,
              image: item.product?.image || null
            },
            quantity: item.quantity || 0
          })),
          totalAmount: order.totalAmount || 0,
          status: order.status || 'pending',
          createdAt: order.createdAt || new Date().toISOString(),
          updatedAt: order.updatedAt || new Date().toISOString(),
          shopName: order.shopDetails?.shopName || 'N/A',
          paymentStatus: order.paymentStatus || 'pending',
          paymentMethod: order.paymentMethod || 'N/A'
        };
      });

      console.log('Transformed orders:', transformedOrders);
      setOrders(transformedOrders);
    } catch (error) {
      console.error('Error fetching orders:', error);
      setError('Failed to fetch orders. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: Order['status']) => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        console.log('No token found, redirecting to login');
        router.replace('/login');
        return;
      }

      const formattedToken = token.trim().startsWith('Bearer ') ? token.trim() : `Bearer ${token.trim()}`;

      const response = await fetch(`${API_BASE_URL}/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Authorization': formattedToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update order status');
      }

      // Update the order status in the local state
      setOrders(prevOrders => 
        prevOrders.map(order => 
          order._id === orderId 
            ? { ...order, status: newStatus }
            : order
        )
      );

      Alert.alert('Success', 'Order status updated successfully');
    } catch (error) {
      console.error('Error updating order status:', error);
      Alert.alert('Error', 'Failed to update order status');
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Text>Loading orders...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchOrders}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {orders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No orders found</Text>
        </View>
      ) : (
        orders.map((order) => (
          <View key={order._id} style={styles.orderCard}>
            <View style={styles.orderHeader}>
              <Text style={styles.orderId}>Order #{order._id.slice(-6)}</Text>
              <View style={styles.statusContainer}>
                <Text style={[
                  styles.orderStatus,
                  { color: getStatusColor(order.status) }
                ]}>
                  {order.status.toUpperCase()}
                </Text>
                <View style={styles.statusDropdown}>
                  <TouchableOpacity 
                    style={styles.statusButton}
                    onPress={() => {
                      Alert.alert(
                        'Update Status',
                        'Select new status',
                        [
                          { text: 'Pending', onPress: () => updateOrderStatus(order._id, 'pending') },
                          { text: 'Processing', onPress: () => updateOrderStatus(order._id, 'processing') },
                          { text: 'Completed', onPress: () => updateOrderStatus(order._id, 'completed') },
                          { text: 'Cancelled', onPress: () => updateOrderStatus(order._id, 'cancelled') },
                          { text: 'Cancel', style: 'cancel' }
                        ]
                      );
                    }}
                  >
                    <MaterialIcons name="edit" size={20} color="#666" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
            
            <View style={styles.customerInfo}>
              <Text style={styles.customerName}>{order.customerName}</Text>
              <Text style={styles.customerPhone}>{order.customerPhone}</Text>
              <Text style={styles.customerAddress}>{order.customerAddress}</Text>
            </View>

            <View style={styles.itemsContainer}>
              {order.items.map((item, index) => (
                <View key={index} style={styles.itemRow}>
                  <Text style={styles.itemName}>{item.product.name}</Text>
                  <View style={styles.itemDetails}>
                    <Text style={styles.itemQuantity}>Qty: {item.quantity}</Text>
                    {/* <Text style={styles.itemPrice}>₹{item.product.price * item.quantity}</Text> */}
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.orderFooter}>
              <Text style={styles.totalAmount}>Total: ₹{order.totalAmount}</Text>
              <Text style={styles.paymentStatus}>
                Payment: {order.paymentStatus} ({order.paymentMethod})
              </Text>
            </View>

            <View style={styles.orderMeta}>
              <Text style={styles.orderDate}>
                Ordered on: {new Date(order.createdAt).toLocaleDateString()}
              </Text>
              <Text style={styles.orderTime}>
                {new Date(order.createdAt).toLocaleTimeString()}
              </Text>
            </View>
          </View>
        ))
      )}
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
    backgroundColor: '#F5F5F5',
    padding: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  orderId: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  orderStatus: {
    fontSize: 14,
    fontWeight: '600',
  },
  customerInfo: {
    marginBottom: 12,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  customerPhone: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  customerAddress: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  itemsContainer: {
    marginBottom: 12,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  itemDetails: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemQuantity: {
    fontSize: 14,
    color: '#666',
    marginRight: 8,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEE',
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  paymentStatus: {
    fontSize: 14,
    color: '#666',
  },
  orderMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  orderDate: {
    fontSize: 12,
    color: '#999',
  },
  orderTime: {
    fontSize: 12,
    color: '#999',
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignSelf: 'center',
  },
  retryButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDropdown: {
    marginLeft: 8,
  },
  statusButton: {
    padding: 4,
  },
});
