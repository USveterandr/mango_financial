import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';

// This app has intentional bugs for your agent to find
const BuggyApp = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // BUG: Missing cleanup function
  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    try {
      const response = await fetch('https://jsonplaceholder.typicode.com/posts');
      const data = await response.json();
      setItems(data);
      setLoading(false);
    } catch (err) {
      // BUG: Error state not properly set
      console.log(err);
      // Missing: setError(err) and setLoading(false)
    }
  };

  // BUG: Missing TypeScript types
  // BUG: Missing keyExtractor for FlatList
  const renderItem = ({ item }) => (
    <TouchableOpacity 
      onPress={() => console.log(item.id)}
      style={styles.item}
    >
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.body}>{item.body}</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text>Loading...</Text>
        {/* BUG: Missing accessibility label */}
      </View>
    );
  }

  // BUG: No error UI when error occurs
  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        renderItem={renderItem}
        // BUG: Missing keyExtractor
        // BUG: Missing onEndReached for pagination
        // BUG: Missing pull-to-refresh
      />
    </View>
  );
};

// BUG: Hardcoded dimensions
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  item: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    // BUG: Missing color for dark mode
  },
  body: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
});

export default BuggyApp;
