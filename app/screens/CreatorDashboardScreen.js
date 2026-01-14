import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, useIsFocused, useRoute } from "@react-navigation/native";
import { supabase } from "../../supabaseClient";

const CreatorDashboardScreen = () => {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const route = useRoute();
  
  const [draftsCount, setDraftsCount] = useState(0);
  const [publishedCount, setPublishedCount] = useState(0);
  const [finishedCount, setFinishedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [userName, setUserName] = useState('');
  const [walletBalance, setWalletBalance] = useState(0);
  
  // ✅ NEW: Quality Validation Statistics
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [validResponsesCount, setValidResponsesCount] = useState(0);
  const [rejectedResponsesCount, setRejectedResponsesCount] = useState(0);
  const [rejectionReasons, setRejectionReasons] = useState({
    time_validation: 0,
    attention_check: 0,
    other: 0
  });

  useEffect(() => {
    if (isFocused) {
      loadUserData();
    }
    
    if (route.params?.showMessage) {
      setMessage(route.params.showMessage);
      setTimeout(() => setMessage(''), 3000);
    }
    
    if (route.params?.awardedAmount && route.params.awardedAmount > 0) {
      setWalletBalance(prev => {
        const newBalance = prev + route.params.awardedAmount;
        console.log(`✅ Creator Wallet updated: ${prev} + ${route.params.awardedAmount} = ${newBalance}`);
        return newBalance;
      });
      
      navigation.setParams({ awardedAmount: undefined });
    }
    
    if (route.params?.refreshKey) {
      loadUserData();
      navigation.setParams({ refreshKey: undefined });
    }
    
    if (route.params?.isProfileComplete !== undefined) {
      console.log('Profile completion status:', route.params.isProfileComplete);
    }
  }, [isFocused, route.params]);

  const checkProfileCompletion = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        Alert.alert("Session Expired", "Please sign in again");
        navigation.navigate("SignIn");
        return false;
      }

      const { data: profileData, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error || !profileData) {
        Alert.alert(
          "Complete Your Profile First",
          "Please complete your profile before creating surveys.",
          [
            { 
              text: "OK", 
              onPress: () => navigation.navigate('ProfileCompletionScreen', { 
                userRole: 'creator',
                comingFrom: 'creator_dashboard'
              }) 
            },
            { 
              text: "Cancel", 
              style: "cancel" 
            }
          ]
        );
        return false;
      }

      const requiredFields = ['full_name', 'gender', 'date_of_birth', 'marital_status'];
      const isProfileComplete = requiredFields.every(field => 
        profileData[field] && profileData[field].toString().trim() !== ''
      );

      if (!isProfileComplete) {
        Alert.alert(
          "Complete Your Profile First",
          "Please complete all profile details before creating surveys.",
          [
            { 
              text: "Complete Profile", 
              onPress: () => navigation.navigate('ProfileCompletionScreen', { 
                userRole: 'creator',
                comingFrom: 'creator_dashboard'
              }) 
            },
            { 
              text: "Cancel", 
              style: "cancel" 
            }
          ]
        );
        return false;
      }

      console.log('✅ Profile complete, allowing survey creation');
      
      return true;
    } catch (error) {
      console.error('Error checking profile:', error);
      return false;
    }
  };

  // ✅ NEW: Load Quality Validation Statistics
  const loadQualityValidationStats = async (userId) => {
    try {
      // Get all surveys by this creator
      const { data: surveys, error: surveysError } = await supabase
        .from('surveys')
        .select('id, title')
        .eq('user_id', userId);

      if (surveysError || !surveys || surveys.length === 0) {
        setValidResponsesCount(0);
        setRejectedResponsesCount(0);
        setTotalEarnings(0);
        setRejectionReasons({ time_validation: 0, attention_check: 0, other: 0 });
        return;
      }

      const surveyIds = surveys.map(s => s.id);

      // Get all responses for these surveys
      const { data: responses, error: responsesError } = await supabase
        .from('survey_responses')
        .select('*')
        .in('survey_id', surveyIds);

      if (responsesError || !responses) {
        console.error('Error loading responses:', responsesError);
        return;
      }

      // Calculate statistics
      let validCount = 0;
      let rejectedCount = 0;
      let totalEarned = 0;
      let timeValidationFailed = 0;
      let attentionCheckFailed = 0;
      let otherReasons = 0;

      responses.forEach(response => {
        if (response.is_valid_response === true && response.payment_status === 'paid') {
          validCount++;
          totalEarned += response.reward_amount || 0;
        } else if (response.is_valid_response === false) {
          rejectedCount++;
          
          // Analyze rejection reasons
          if (response.time_validation_passed === false) {
            timeValidationFailed++;
          } else if (response.attention_check_passed === false) {
            attentionCheckFailed++;
          } else {
            otherReasons++;
          }
        }
      });

      setValidResponsesCount(validCount);
      setRejectedResponsesCount(rejectedCount);
      setTotalEarnings(totalEarned);
      setRejectionReasons({
        time_validation: timeValidationFailed,
        attention_check: attentionCheckFailed,
        other: otherReasons
      });

      console.log('Quality validation stats loaded:', {
        valid: validCount,
        rejected: rejectedCount,
        earnings: totalEarned,
        timeFailed: timeValidationFailed,
        attentionFailed: attentionCheckFailed
      });

    } catch (error) {
      console.error('Error loading quality validation stats:', error);
    }
  };

  const loadUserData = async () => {
    try {
      setLoading(true);
      
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError || !user) {
        Alert.alert("Session Expired", "Please sign in again");
        navigation.navigate("SignIn");
        return;
      }
      
      setCurrentUser(user);
      
      if (user.user_metadata?.full_name) {
        const firstName = user.user_metadata.full_name.split(' ')[0];
        setUserName(firstName);
      } else {
        const { data: profileData, error: profileError } = await supabase
          .from('user_profiles')
          .select('full_name')
          .eq('user_id', user.id)
          .single();
        
        if (!profileError && profileData?.full_name) {
          const firstName = profileData.full_name.split(' ')[0];
          setUserName(firstName);
        } else {
          setUserName(user.email?.split('@')[0] || 'Creator');
        }
      }
      
      // Load wallet balance
      const { data: walletData, error: walletError } = await supabase
        .from('user_profiles')
        .select('wallet_balance')
        .eq('user_id', user.id)
        .single();
      
      if (!walletError && walletData?.wallet_balance !== undefined) {
        setWalletBalance(walletData.wallet_balance);
      }
      
      // Load survey counts
      await loadUserSurveys(user.id);
      
      // ✅ NEW: Load quality validation statistics
      await loadQualityValidationStats(user.id);
      
    } catch (error) {
      console.error('Error loading user data:', error);
      Alert.alert("Error", "Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const loadUserSurveys = async (userId) => {
    try {
      const { count: draftsCount, error: draftsError } = await supabase
        .from('surveys')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'draft')
        .eq('user_id', userId);
      
      if (draftsError) {
        console.error('Drafts count error:', draftsError);
      } else {
        setDraftsCount(draftsCount || 0);
      }

      const { count: publishedCount, error: publishedError } = await supabase
        .from('surveys')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'published')
        .eq('user_id', userId);
      
      if (publishedError) {
        console.error('Published count error:', publishedError);
      } else {
        setPublishedCount(publishedCount || 0);
      }

      const { count: finishedCount, error: finishedError } = await supabase
        .from('surveys')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'finished')
        .eq('user_id', userId);
      
      if (finishedError) {
        console.error('Finished count error:', finishedError);
      } else {
        setFinishedCount(finishedCount || 0);
      }

    } catch (error) {
      console.error('Error loading user surveys:', error);
      Alert.alert("Error", "Failed to load surveys data");
    }
  };

  const refreshData = async () => {
    setRefreshing(true);
    if (currentUser) {
      await loadUserSurveys(currentUser.id);
      await loadQualityValidationStats(currentUser.id); // ✅ NEW: Refresh stats
    } else {
      await loadUserData();
    }
    setRefreshing(false);
  };

  const handleDraftsPress = () => {
    navigation.navigate('DraftsScreen');
  };

  const handlePublishedPress = () => {
    navigation.navigate('PublishedSurveysScreen');
  };

  const handleFinishedPress = () => {
    if (finishedCount > 0) {
      navigation.navigate('FinishedSurveysScreen');
    } else {
      Alert.alert(
        "No Finished Surveys",
        "You haven't finished any surveys yet.\n\nTo finish a survey:\n1. Go to Published Surveys\n2. Click ••• on a survey\n3. Select 'Finish Survey'\n\nIt will then appear here!",
        [
          { 
            text: "Go to Published", 
            onPress: () => navigation.navigate('PublishedSurveysScreen')
          },
          { text: "OK", style: "cancel" }
        ]
      );
    }
  };

  const handleNavigateToCreateSurvey = async () => {
    const canProceed = await checkProfileCompletion();
    if (canProceed) {
      navigation.navigate('CreateNewSurvey');
    }
  };

  const handleCreateNewSurvey = async () => {
    const canProceed = await checkProfileCompletion();
    if (canProceed) {
      navigation.navigate("CreateNewSurvey");
    }
  };

  const handleNavigateToWallet = () => {
    navigation.navigate('WalletScreen', { walletBalance });
  };

  // ✅ NEW: Navigate to detailed statistics
  const handleViewDetailedStats = () => {
    navigation.navigate('PublishedSurveysScreen', { 
      showStats: true,
      statsData: {
        validResponses: validResponsesCount,
        rejectedResponses: rejectedResponsesCount,
        totalEarnings: totalEarnings,
        rejectionReasons: rejectionReasons
      }
    });
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF7800" />
        <Text style={styles.loadingText}>Loading your dashboard...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#FF7800", "#FFD464"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.welcomeText}>
              Welcome, {userName}
            </Text>
            <Text style={styles.headerSubtitle}>
              Design and Manage your surveys
            </Text>
          </View>

          <View style={styles.headerIconContainer}>
            <MaterialCommunityIcons
              name="clipboard-edit-outline"
              size={35}
              color="#fff"
            />
            
            <TouchableOpacity 
              style={styles.walletButton}
              onPress={handleNavigateToWallet}
            >
              <MaterialIcons name="account-balance-wallet" size={18} color="#FF7800" />
              <Text style={styles.walletText}>Rs {walletBalance}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {message ? (
        <View style={styles.messageBanner}>
          <MaterialCommunityIcons name="check-circle" size={20} color="#4CAF50" />
          <Text style={styles.messageText}>{message}</Text>
        </View>
      ) : null}

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshData}
            colors={['#FF7800']}
            tintColor="#FF7800"
          />
        }
      >
        {/* ✅ NEW: Quality Validation Statistics Card */}
        <View style={styles.statsCard}>
          <View style={styles.statsHeader}>
            <MaterialCommunityIcons name="chart-box" size={22} color="#FF7800" />
            <Text style={styles.statsTitle}>Quality Validation Stats</Text>
            <TouchableOpacity onPress={handleViewDetailedStats} style={styles.viewDetailsButton}>
              <Text style={styles.viewDetailsText}>View Details</Text>
              <MaterialIcons name="chevron-right" size={16} color="#FF7800" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <MaterialCommunityIcons name="check-circle" size={20} color="#4CAF50" />
              <Text style={styles.statNumber}>{validResponsesCount}</Text>
              <Text style={styles.statLabel}>Valid</Text>
            </View>
            
            <View style={styles.statItem}>
              <MaterialCommunityIcons name="close-circle" size={20} color="#F44336" />
              <Text style={styles.statNumber}>{rejectedResponsesCount}</Text>
              <Text style={styles.statLabel}>Rejected</Text>
            </View>
            
            <View style={styles.statItem}>
              <MaterialCommunityIcons name="currency-inr" size={20} color="#FF9800" />
              <Text style={styles.statNumber}>Rs {totalEarnings}</Text>
              <Text style={styles.statLabel}>Earned</Text>
            </View>
            
            <View style={styles.statItem}>
              <MaterialCommunityIcons name="shield-check" size={20} color="#2196F3" />
              <Text style={styles.statNumber}>
                {validResponsesCount + rejectedResponsesCount > 0 
                  ? Math.round((validResponsesCount / (validResponsesCount + rejectedResponsesCount)) * 100)
                  : 0}%
              </Text>
              <Text style={styles.statLabel}>Success Rate</Text>
            </View>
          </View>
          
          {/* Rejection Reasons Breakdown */}
          {(rejectedResponsesCount > 0) && (
            <View style={styles.rejectionBreakdown}>
              <Text style={styles.breakdownTitle}>Rejection Reasons:</Text>
              <View style={styles.reasonRow}>
                <View style={[styles.reasonBadge, styles.timeBadge]}>
                  <MaterialIcons name="access-time" size={12} color="#fff" />
                  <Text style={styles.reasonText}>Time: {rejectionReasons.time_validation}</Text>
                </View>
                <View style={[styles.reasonBadge, styles.attentionBadge]}>
                  <MaterialCommunityIcons name="psychology" size={12} color="#fff" />
                  <Text style={styles.reasonText}>Attention: {rejectionReasons.attention_check}</Text>
                </View>
                <View style={[styles.reasonBadge, styles.otherBadge]}>
                  <MaterialIcons name="error-outline" size={12} color="#fff" />
                  <Text style={styles.reasonText}>Other: {rejectionReasons.other}</Text>
                </View>
              </View>
            </View>
          )}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Surveys</Text>
          <Text style={styles.surveyCountNote}>
            Total: {draftsCount + publishedCount + finishedCount}
          </Text>
        </View>

        <SurveyStatusCard
          iconName="pencil-outline"
          title="Drafts"
          description="Work in progress"
          count={draftsCount}
          onPress={handleDraftsPress}
          disabled={draftsCount === 0}
        />

        <SurveyStatusCard
          iconName="send"
          title="Published"
          description="Live and collecting"
          count={publishedCount}
          onPress={handlePublishedPress}
          disabled={publishedCount === 0}
        />

        <SurveyStatusCard
          iconName="check-circle-outline"
          title="Finished"
          description="Analysis ready"
          count={finishedCount}
          onPress={handleFinishedPress}
          disabled={finishedCount === 0}
        />

        <View style={styles.extraSpacing} />

        <TouchableOpacity
          style={styles.fabButtonInScroll}
          onPress={handleCreateNewSurvey}
        >
          <LinearGradient
            colors={["#FF7800", "#FFD464"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.fabGradient}
          >
            <MaterialIcons name="add" size={35} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
        
      </ScrollView>

      <LinearGradient
        colors={["#FF7800", "#FFD464"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.bottomNav}
      >
        <TabItem 
          iconName="clipboard-list" 
          label="Surveys" 
          isCurrent={true} 
          onPress={() => {}} 
        />
        
        <TabItem 
          iconName="plus-circle-outline" 
          label="Create" 
          isCurrent={false} 
          onPress={handleNavigateToCreateSurvey}
        />

        <TabItem 
          iconName="account" 
          label="Profile" 
          isCurrent={false} 
          onPress={() => navigation.navigate('ProfileViewScreen')}
        />
      </LinearGradient>
    </View>
  );
};

const SurveyStatusCard = ({ iconName, title, description, count, onPress, disabled }) => (
  <TouchableOpacity 
    style={[
      styles.cardContainer,
      disabled && styles.disabledCard
    ]} 
    onPress={onPress}
    disabled={disabled}
    activeOpacity={disabled ? 1 : 0.7}
  >
    <LinearGradient
      colors={["#FFFFFF", "#FFF8E1"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.cardGradient}
    >
      <View style={styles.cardContent}>
        <LinearGradient
          colors={["#FF9933", "#FFD464"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.cardIconContainer}
        >
          <MaterialCommunityIcons name={iconName} size={30} color="#fff" />
        </LinearGradient>

        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardDescription}>{description}</Text>
        </View>
      </View>

      <LinearGradient
        colors={["#FF7800", "#FFD464"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.countBadge}
      >
        <Text style={styles.countText}>{count}</Text>
      </LinearGradient>
    </LinearGradient>
  </TouchableOpacity>
);

const TabItem = ({ iconName, label, isCurrent, onPress }) => (
  <TouchableOpacity style={styles.tabItem} onPress={onPress} activeOpacity={0.7}>
    <MaterialCommunityIcons
      name={iconName}
      size={24}
      color={isCurrent ? "#fff" : "rgba(255, 255, 255, 0.6)"}
    />
    <Text
      style={[
        styles.tabLabel,
        { color: isCurrent ? "#fff" : "rgba(255, 255, 255, 0.6)" },
      ]}
    >
      {label}
    </Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  loadingText: {
    marginTop: 20,
    fontSize: 16,
    color: '#666',
  },
  header: {
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 30,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    elevation: 5,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  headerTextContainer: {
    flex: 1,
    marginRight: 10,
  },
  headerIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 5,
  },
  welcomeText: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
  },
  walletButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    elevation: 3,
    marginTop: 10,
  },
  walletText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FF7800',
    marginLeft: 5,
  },
  messageBanner: {
    backgroundColor: '#E8F5E9',
    padding: 12,
    marginHorizontal: 20,
    marginTop: -15,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  messageText: {
    color: '#2E7D32',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
    marginTop: 10,
  },
  
  // ✅ NEW: Statistics Card Styles
  statsCard: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 16,
    marginBottom: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 8,
    flex: 1,
  },
  viewDetailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewDetailsText: {
    fontSize: 12,
    color: '#FF7800',
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
  rejectionBreakdown: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 12,
  },
  breakdownTitle: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
    marginBottom: 8,
  },
  reasonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reasonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  timeBadge: {
    backgroundColor: '#FF9800',
  },
  attentionBadge: {
    backgroundColor: '#9C27B0',
  },
  otherBadge: {
    backgroundColor: '#757575',
  },
  reasonText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
    marginLeft: 4,
  },
  
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 5,
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#333",
  },
  surveyCountNote: {
    fontSize: 12,
    color: "#666",
    fontStyle: 'italic',
  },
  extraSpacing: {
    height: 20,
  },
  cardContainer: {
    marginVertical: 12,
    borderRadius: 15,
    backgroundColor: "transparent",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#FFD464",
  },
  disabledCard: {
    opacity: 0.6,
  },
  cardGradient: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderRadius: 15,
    minHeight: 100,
    shadowColor: "#FFD464",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 1,
    elevation: 1,
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  cardIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 20,
  },
  cardText: {
    flex: 1,
    justifyContent: "center",
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 5,
  },
  cardDescription: {
    fontSize: 14,
    color: "#666",
  },
  countBadge: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },
  countText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 18,
  },
  fabButtonInScroll: {
    alignSelf: "flex-end",
    marginTop: 20,
    marginRight: 10,
    width: 70,
    height: 70,
    borderRadius: 35,
    elevation: 8,
    shadowColor: "#FF7800",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.6,
    shadowRadius: 5,
    overflow: "hidden",
    marginBottom: 50,
  },
  fabGradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  bottomNav: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    height: 70,
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    elevation: 10,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
  },
  tabItem: {
    alignItems: "center",
    padding: 5,
    flex: 1,
    justifyContent: "center",
  },
  tabLabel: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: "bold",
  },
});

export default CreatorDashboardScreen;