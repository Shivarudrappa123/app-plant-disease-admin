import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';

const API_BASE_URL = 'http://192.168.170.135:5000';

interface Order {
  _id: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  items: {
    product: {
      name: string;
      price: number;
    };
    quantity: number;
  }[];
}

interface StatCard {
  title: string;
  value: string;
  icon: string;
  color: string;
}

interface ChartData {
  label: string;
  value: number;
}

interface TopProduct {
  name: string;
  sales: number;
  revenue: number;
}

export default function AnalyticsScreen() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        console.log('No token found, redirecting to login');
        router.replace('/login');
        return;
      }

      const formattedToken = token.trim().startsWith('Bearer ') ? token.trim() : `Bearer ${token.trim()}`;
      
      const response = await fetch(`${API_BASE_URL}/api/orders/shop`, {
        method: 'GET',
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
          router.replace('/login');
          return;
        }
        throw new Error(errorData.message || 'Failed to fetch orders');
      }

      const data = await response.json();
      setOrders(data);
    } catch (error) {
      console.error('Error fetching orders:', error);
      setError('Failed to fetch analytics data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOrders();
  };

  // Calculate total revenue
  const totalRevenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);

  // Calculate total orders
  const totalOrders = orders.length;

  // Calculate average order value
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // Calculate customer growth (assuming unique customers per day)
  const uniqueCustomers = new Set(orders.map(order => order._id)).size;
  const customerGrowth = '+24%'; // This would need to be calculated based on historical data

  // Prepare sales data for the chart
  const getLast7Days = () => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      days.push(date.toISOString().split('T')[0]);
    }
    return days;
  };

  const last7Days = getLast7Days();
  const salesData: ChartData[] = last7Days.map(day => {
    const dayOrders = orders.filter(order => 
      order.createdAt.split('T')[0] === day
    );
    const dayRevenue = dayOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    return {
      label: new Date(day).toLocaleDateString('en-US', { weekday: 'short' }),
      value: dayRevenue
    };
  });

  // Calculate top products
  const productMap = new Map<string, { sales: number; revenue: number }>();
  orders.forEach(order => {
    order.items.forEach(item => {
      const productName = item.product.name;
      const current = productMap.get(productName) || { sales: 0, revenue: 0 };
      productMap.set(productName, {
        sales: current.sales + item.quantity,
        revenue: current.revenue + (item.product.price * item.quantity)
      });
    });
  });

  const topProducts: TopProduct[] = Array.from(productMap.entries())
    .map(([name, data]) => ({
      name,
      sales: data.sales,
      revenue: data.revenue
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 4);

  const statCards: StatCard[] = [
    {
      title: 'Total Revenue',
      value: `₹${totalRevenue.toFixed(2)}`,
      icon: 'currency-rupee',
      color: '#4CAF50',
    },
    {
      title: 'Total Orders',
      value: totalOrders.toString(),
      icon: 'shopping-cart',
      color: '#2196F3',
    },
    {
      title: 'Average Order Value',
      value: `₹${averageOrderValue.toFixed(2)}`,
      icon: 'trending-up',
      color: '#FFA000',
    },
    {
      title: 'Customer Growth',
      value: customerGrowth,
      icon: 'people',
      color: '#9C27B0',
    },
  ];

  if (loading) {
    return (
      <View style={styles.container}>
        <Text>Loading analytics...</Text>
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
      <View style={styles.header}>
        <Text style={styles.title}>Analytics</Text>
        {/* <View style={styles.dateFilter}>
          <Text style={styles.dateText}>Last 7 Days</Text>
          <MaterialIcons name="keyboard-arrow-down" size={24} color="#666" />
        </View> */}
      </View>

      <View style={styles.statsContainer}>
        {statCards.map((card, index) => (
          <View key={index} style={styles.statCard}>
            <View style={[styles.iconContainer, { backgroundColor: card.color }]}>
              <MaterialIcons name={card.icon as any} size={24} color="#fff" />
            </View>
            <Text style={styles.statValue}>{card.value}</Text>
            <Text style={styles.statTitle}>{card.title}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Sales Overview</Text>
        <View style={styles.chartContainer}>
          {salesData.map((data, index) => (
            <View key={index} style={styles.chartBarContainer}>
              <View
                style={[
                  styles.chartBar,
                  { height: (data.value / Math.max(...salesData.map(d => d.value))) * 150 },
                ]}
              />
              <Text style={styles.chartLabel}>{data.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Top Products</Text>
        <View style={styles.productsList}>
          {topProducts.map((product, index) => (
            <View key={index} style={styles.productItem}>
              <Text style={styles.productName}>{product.name}</Text>
              <View style={styles.productStats}>
                <Text style={styles.productSales}>{product.sales} sales</Text>
                <Text style={styles.productRevenue}>₹{product.revenue.toFixed(2)}</Text>
              </View>
            </View>
          ))}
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
  dateFilter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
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
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  statTitle: {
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
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 200,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  chartBarContainer: {
    alignItems: 'center',
    width: '12%',
  },
  chartBar: {
    width: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 4,
    marginBottom: 8,
  },
  chartLabel: {
    fontSize: 12,
    color: '#666',
  },
  productsList: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  productName: {
    fontSize: 14,
    color: '#333',
  },
  productStats: {
    alignItems: 'flex-end',
  },
  productSales: {
    fontSize: 12,
    color: '#666',
  },
  productRevenue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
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
}); 