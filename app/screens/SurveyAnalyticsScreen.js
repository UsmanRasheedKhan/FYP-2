import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, Alert, SafeAreaView, Platform,
    StatusBar, Dimensions, Animated
} from 'react-native';
import { supabase } from '../../supabaseClient';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { PieChart, BarChart, LineChart } from 'react-native-chart-kit';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const { width } = Dimensions.get('window');

const SurveyAnalyticsScreen = ({ route, navigation }) => {
    const { survey } = route.params;

    const [loading, setLoading] = useState(true);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [analytics, setAnalytics] = useState(null);
    const [surveyData, setSurveyData] = useState(survey);

    const [globalChartType, setGlobalChartType] = useState('pie');
    const [questionChartTypes, setQuestionChartTypes] = useState({});

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(50)).current;

    // Setup the animations
    useEffect(() => {
        fetchSurveyAnalytics();
    }, []);

    useEffect(() => {
        if (analytics) {
            Animated.parallel([
                Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
                Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true })
            ]).start();
        }
    }, [analytics]);

    const parseJsonFallback = (rawData) => {
        if (!rawData) return null;
        if (typeof rawData === 'string') {
            try {
                return JSON.parse(rawData);
            } catch (e) {
                return null; // Fails to parse
            }
        }
        return rawData; // Already an object/array
    };

    const parseQuestionList = (rawQuestions) => {
        const parsed = parseJsonFallback(rawQuestions);
        if (Array.isArray(parsed)) return parsed;
        if (parsed && typeof parsed === "object") return Object.values(parsed);
        return [];
    };

    const fetchSurveyAnalytics = async () => {
        try {
            setLoading(true);

            const { data: responseData, error } = await supabase
                .from('survey_responses')
                .select('*')
                .eq('survey_id', survey.id);

            if (error) throw error;

            // Extract Questions
            const questions = parseQuestionList(surveyData.questions || []);
            const processedSurveyData = { ...surveyData, questions, responses: responseData || [] };
            setSurveyData(processedSurveyData);

            const processedAnalytics = processSurveyData(processedSurveyData);
            setAnalytics(processedAnalytics);

        } catch (err) {
            console.error('Error fetching analytics:', err);
            Alert.alert('Error', 'Failed to load survey analytics.');
        } finally {
            setLoading(false);
        }
    };

    const processSurveyData = (data) => {
        const responses = data.responses || [];
        const questions = data.questions || [];

        // Valid responses are those that passed quality validation or didn't fail it
        const validResponses = responses.filter(r => r.is_valid_response !== false);

        // Average time taken calculation based on DB field
        let totalTime = 0;
        let timeCount = 0;
        validResponses.forEach(r => {
            if (r.time_taken) {
                totalTime += Number(r.time_taken);
                timeCount++;
            }
        });
        const avgTime = timeCount > 0 ? Math.round(totalTime / timeCount) : 0;

        const analyticsData = {
            totalResponses: responses.length,
            validResponses: validResponses.length,
            filteredResponses: responses.length - validResponses.length,
            averageTime: avgTime,
            questionAnalytics: []
        };

        questions.forEach((question, index) => {
            const qType = question.questionType || question.type || 'text';
            const qText = question.questionText || question.question || question.text || `Question ${index + 1}`;

            let actualOptions = [];
            if (question.options) {
                actualOptions = parseJsonFallback(question.options) || [];
                if (!Array.isArray(actualOptions) && typeof actualOptions === "object") {
                    actualOptions = Object.values(actualOptions);
                }
            }
            actualOptions = actualOptions.map(opt => typeof opt === 'string' ? opt.trim() : (opt.text || opt.label || '')).filter(Boolean);

            if (['multiple_choice', 'radio_choice', 'dropdown'].includes(qType)) {
                const optionCounts = {};
                actualOptions.forEach(opt => optionCounts[opt] = 0);

                validResponses.forEach(response => {
                    let respData = parseJsonFallback(response.response_data || response.answers) || [];
                    let answer = null;

                    if (Array.isArray(respData)) {
                        const found = respData.find(r => r.questionText === qText || r.questionId == question.id || r.questionId == index + 1);
                        if (found) answer = found.answer;
                    } else {
                        answer = respData[qText] || respData[index];
                    }

                    if (answer && typeof answer === 'string') answer = answer.trim();

                    if (answer && optionCounts.hasOwnProperty(answer)) optionCounts[answer]++;
                    else if (answer && !optionCounts.hasOwnProperty(answer)) {
                        optionCounts[answer] = 1;
                    }
                });

                const chartData = Object.entries(optionCounts).map(([opt, count], idx) => ({
                    name: opt, count: count, color: getColorForIndex(idx),
                    legendFontColor: '#333', legendFontSize: 12
                }));

                analyticsData.questionAnalytics.push({ question: qText, type: qType, chartData, totalResponses: validResponses.length });

            } else if (qType === 'checkboxes') {
                const optionCounts = {};
                actualOptions.forEach(opt => optionCounts[opt] = 0);

                validResponses.forEach(response => {
                    let respData = parseJsonFallback(response.response_data || response.answers) || [];
                    let answers = [];

                    if (Array.isArray(respData)) {
                        const found = respData.find(r => r.questionText === qText || r.questionId == question.id || r.questionId == index + 1);
                        if (found && Array.isArray(found.answer)) answers = found.answer;
                        else if (found && typeof found.answer === 'string') answers = [found.answer];
                    } else {
                        answers = respData[qText] || respData[index] || [];
                        if (typeof answers === 'string') answers = [answers];
                    }

                    answers.forEach(ans => {
                        if (typeof ans === 'string') ans = ans.trim();
                        if (optionCounts.hasOwnProperty(ans)) optionCounts[ans]++;
                        else if (ans) optionCounts[ans] = 1;
                    });
                });

                const chartData = Object.entries(optionCounts).map(([opt, count], idx) => ({
                    name: opt, count: count, color: getColorForIndex(idx),
                    legendFontColor: '#333', legendFontSize: 12
                }));

                analyticsData.questionAnalytics.push({ question: qText, type: qType, chartData, totalResponses: validResponses.length });

            } else if (['rating', 'linear_scale', 'linear_rating'].includes(qType)) {
                const ratingCounts = {};
                const maxRating = Number(question.scaleMax) || 5;
                const minRating = Number(question.scaleMin) || 1;

                for (let i = minRating; i <= maxRating; i++) ratingCounts[i] = 0;

                validResponses.forEach(response => {
                    let respData = parseJsonFallback(response.response_data || response.answers) || [];
                    let answer = null;

                    if (Array.isArray(respData)) {
                        const found = respData.find(r => r.questionText === qText || r.questionId == question.id || r.questionId == index + 1);
                        if (found) answer = Number(found.answer);
                    } else {
                        answer = Number(respData[qText] || respData[index]);
                    }

                    if (answer && !isNaN(answer)) {
                        if (ratingCounts.hasOwnProperty(answer)) ratingCounts[answer]++;
                        else ratingCounts[answer] = 1;
                    }
                });

                const chartData = Object.entries(ratingCounts).map(([rating, count], idx) => ({
                    name: `${rating}`, count: count, color: getColorForIndex(idx),
                    legendFontColor: '#333', legendFontSize: 12
                }));

                const totalRatings = Object.entries(ratingCounts).reduce((sum, [rating, count]) => sum + (Number(rating) * count), 0);
                const actualSetCount = Object.values(ratingCounts).reduce((sum, count) => sum + count, 0);
                const averageRating = actualSetCount > 0 ? (totalRatings / actualSetCount).toFixed(1) : 0;

                analyticsData.questionAnalytics.push({ question: qText, type: qType, chartData, totalResponses: validResponses.length, averageRating });
            }
        });

        return analyticsData;
    };

    const getColorForIndex = (index) => {
        const colors = ['#FF7800', '#FF9800', '#FFD464', '#4CAF50', '#2196F3', '#9C27B0', '#00BCD4', '#795548', '#607D8B', '#E91E63'];
        return colors[index % colors.length];
    };

    const getQuestionChartType = (index) => {
        return questionChartTypes[index] || globalChartType;
    };

    const setQuestionChartType = (index, type) => {
        setQuestionChartTypes(prev => ({
            ...prev,
            [index]: type
        }));
    };

    const exportResponsesCSV = async () => {
        try {
            if (!analytics || !surveyData.responses || surveyData.responses.length === 0) {
                Alert.alert('No Data', 'No responses available to export');
                return;
            }

            const validResponses = surveyData.responses.filter(r => r.is_valid_response !== false);
            if (validResponses.length === 0) {
                Alert.alert('No Valid Data', 'No valid responses available to export.');
                return;
            }

            let csvContent = 'Response ID,User ID,Date,Time Spent (s),Payment Status';
            surveyData.questions.forEach((q, i) => {
                const qText = q.questionText || q.question || q.text || `Q${i + 1}`;
                csvContent += `,Q${i + 1}: ${qText.replace(/,/g, ';')}`;
            });
            csvContent += '\n';

            validResponses.forEach((res, index) => {
                let row = `R${index + 1},${res.user_id || 'Anonymous'},${res.created_at || 'N/A'},${res.time_taken || 'N/A'},${res.payment_status || 'N/A'}`;

                surveyData.questions.forEach((q, i) => {
                    const qText = q.questionText || q.question || q.text || `Q${i + 1}`;
                    let answer = 'No answer';

                    let respData = parseJsonFallback(res.response_data || res.answers) || [];
                    if (Array.isArray(respData)) {
                        const found = respData.find(r => r.questionText === qText || r.questionId == q.id || r.questionId == i + 1);
                        if (found) {
                            if (Array.isArray(found.answer)) answer = found.answer.join('; ');
                            else answer = String(found.answer);
                        }
                    } else {
                        const val = respData[qText] || respData[i];
                        if (val) answer = Array.isArray(val) ? val.join('; ') : String(val);
                    }

                    row += `,${answer.replace(/,/g, ';').replace(/\n/g, ' ')}`;
                });
                csvContent += row + '\n';
            });

            const fileUri = FileSystem.documentDirectory + `survey_${surveyData.id}_responses.csv`;
            await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: FileSystem.EncodingType.UTF8 });

            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: 'Download Survey Responses' });
            } else {
                Alert.alert('Error', 'Sharing is not available on this device');
            }
        } catch (error) {
            console.error('Error exporting responses:', error);
            Alert.alert('Error', 'Failed to export responses');
        }
    };

    const exportToPowerBI = async () => {
        Alert.alert(
            'Power BI Export',
            `Survey: ${surveyData.title}\nResponses: ${analytics?.totalResponses || 0}\n\nWe generate native CSVs perfectly aligned for Power BI import. Click "Download Responses (CSV)" below, then load the data file directly into Power BI Desktop via "Get Data > Text/CSV".`,
            [{ text: 'Got It', style: 'default' }]
        );
    };

    const deleteSurvey = async () => {
        // Analytics is for published/finished, but we should always warn the user.
        Alert.alert(
            'Delete Survey',
            'Are you sure you want to completely delete this survey and its data? This action cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Download CSV First', onPress: exportResponsesCSV },
                { text: 'Delete Anyway', style: 'destructive', onPress: confirmDelete }
            ]
        );
    };

    const confirmDelete = async () => {
        try {
            setDeleteLoading(true);
            const { error } = await supabase.from('surveys').delete().eq('id', surveyData.id);
            if (error) throw error;

            Alert.alert('Deleted', 'The survey has been successfully deleted.', [
                { text: 'OK', onPress: () => navigation.goBack() }
            ]);
        } catch (error) {
            console.error('Error deleting survey:', error);
            Alert.alert('Error', 'Failed to delete survey. Please ensure you are connected to the internet.');
        } finally {
            setDeleteLoading(false);
        }
    };

    const renderPieChart = (data) => {
        const validData = data.filter(item => item.count > 0);
        if (validData.length === 0) return <View style={styles.noDataContainer}><Text style={styles.noDataText}>No responses yet</Text></View>;

        return (
            <PieChart
                data={validData}
                width={width - 40}
                height={220}
                chartConfig={{ color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})` }}
                accessor="count"
                backgroundColor="transparent"
                paddingLeft="15"
                absolute
            />
        );
    };

    const renderBarChart = (data) => {
        const validData = data.filter(item => item.count > 0);
        if (validData.length === 0) return <View style={styles.noDataContainer}><Text style={styles.noDataText}>No responses yet</Text></View>;

        const chartData = {
            labels: validData.map(item => item.name.length > 8 ? item.name.substring(0, 8) + '...' : item.name),
            datasets: [{ data: validData.map(item => item.count) }]
        };

        return (
            <BarChart
                data={chartData}
                width={width - 40}
                height={220}
                chartConfig={{
                    backgroundColor: '#fff', backgroundGradientFrom: '#fff', backgroundGradientTo: '#fff',
                    decimalPlaces: 0, color: (opacity = 1) => `rgba(255, 120, 0, ${opacity})`,
                    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                    style: { borderRadius: 16 }
                }}
                verticalLabelRotation={30}
                style={{ marginVertical: 8, borderRadius: 16 }}
            />
        );
    };

    const renderLineChart = (data) => {
        const validData = data.filter(item => item.count > 0);
        if (validData.length === 0) return <View style={styles.noDataContainer}><Text style={styles.noDataText}>No responses yet</Text></View>;

        const chartData = {
            labels: validData.map(item => item.name.length > 8 ? item.name.substring(0, 8) + '...' : item.name),
            datasets: [{ data: validData.map(item => item.count), strokeWidth: 3 }]
        };

        return (
            <LineChart
                data={chartData}
                width={width - 40}
                height={220}
                chartConfig={{
                    backgroundColor: '#fff', backgroundGradientFrom: '#fff', backgroundGradientTo: '#fff',
                    decimalPlaces: 0, color: (opacity = 1) => `rgba(255, 212, 100, ${opacity})`,
                    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                    propsForDots: { r: "5", strokeWidth: "2", stroke: "#FF7800" },
                    style: { borderRadius: 16 }
                }}
                bezier
                verticalLabelRotation={30}
                style={{ marginVertical: 8, borderRadius: 16 }}
            />
        );
    };

    const renderRatingChart = (data, averageRating) => {
        const validData = data.filter(item => item.count > 0);
        if (validData.length === 0) return <View style={styles.noDataContainer}><Text style={styles.noDataText}>No responses yet</Text></View>;

        const chartData = {
            labels: validData.map(item => item.name),
            datasets: [{ data: validData.map(item => item.count) }]
        };

        return (
            <View>
                <LinearGradient colors={['#FFF8EE', '#FFFAF2']} style={styles.averageRatingContainer}>
                    <Text style={styles.averageRatingText}>Average Rating: {averageRating}</Text>
                </LinearGradient>
                <BarChart
                    data={chartData}
                    width={width - 50}
                    height={220}
                    chartConfig={{
                        backgroundColor: '#fff', backgroundGradientFrom: '#fff', backgroundGradientTo: '#fff',
                        decimalPlaces: 0, color: (opacity = 1) => `rgba(255, 120, 0, ${opacity})`,
                        labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                        style: { borderRadius: 16 }
                    }}
                    style={{ marginVertical: 8, borderRadius: 16 }}
                />
            </View>
        );
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#FF7800" />
                <Text style={styles.loadingText}>Loading Analytics...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />

            {/* 
        Professional Linear Gradient Header:
        Removed the unpublish/publish status buttons from the header.
        Beautifully curved border layout matching the native design.
      */}
            <LinearGradient colors={['#FF7800', '#FFD464']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
                <View style={styles.headerContent}>
                    <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
                        <MaterialIcons name="arrow-back" size={28} color="#fff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Survey Analytics</Text>
                    {/* Spacer to perfectly center the title against the back button */}
                    <View style={{ width: 38 }} />
                </View>
            </LinearGradient>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                {/* Main Stats Card */}
                <Animated.View style={[styles.mainCard, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                    <View style={styles.surveyTitleRow}>
                        {/* Draft Tag removed completely */}
                        <Text style={styles.surveyTitle}>{surveyData?.title || 'Untitled Survey'}</Text>
                    </View>
                    <Text style={styles.surveyDescription}>{surveyData?.description || 'No description provided'}</Text>

                    <View style={styles.statsGrid}>
                        <View style={styles.statBox}>
                            <View style={[styles.iconCircle, { backgroundColor: '#FFF3E0' }]}>
                                <MaterialCommunityIcons name="poll" size={24} color="#FF7800" />
                            </View>
                            <Text style={styles.statValue}>{analytics?.validResponses || 0}</Text>
                            <Text style={styles.statLabel}>Valid</Text>
                        </View>
                        <View style={styles.statBox}>
                            <View style={[styles.iconCircle, { backgroundColor: '#FCE4EC' }]}>
                                <MaterialCommunityIcons name="filter" size={24} color="#E91E63" />
                            </View>
                            <Text style={styles.statValue}>{analytics?.filteredResponses || 0}</Text>
                            <Text style={styles.statLabel}>Filtered</Text>
                        </View>
                        <View style={styles.statBox}>
                            <View style={[styles.iconCircle, { backgroundColor: '#FFF8E1' }]}>
                                <MaterialCommunityIcons name="clock-outline" size={24} color="#FFB300" />
                            </View>
                            <Text style={styles.statValue}>{analytics?.averageTime || 0}s</Text>
                            <Text style={styles.statLabel}>Avg Time</Text>
                        </View>
                        <View style={styles.statBox}>
                            <View style={[styles.iconCircle, { backgroundColor: '#E8F5E9' }]}>
                                <MaterialCommunityIcons name="format-list-numbered" size={24} color="#4CAF50" />
                            </View>
                            <Text style={styles.statValue}>{surveyData?.questions?.length || 0}</Text>
                            <Text style={styles.statLabel}>Questions</Text>
                        </View>
                    </View>
                </Animated.View>

                {/* Global Chart Toggle Box */}
                <View style={styles.globalToggleContainer}>
                    <Text style={styles.globalToggleLabel}>Global Chart Style</Text>
                    <View style={styles.chartTypeSelector}>
                        <TouchableOpacity style={[styles.chartTypeButton, globalChartType === 'pie' && styles.activeChartType]} onPress={() => { setGlobalChartType('pie'); setQuestionChartTypes({}); }}>
                            <Ionicons name="pie-chart" size={18} color={globalChartType === 'pie' ? 'white' : '#FF7800'} />
                            <Text style={[styles.chartTypeText, globalChartType === 'pie' && styles.activeChartTypeText]}>Pie</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.chartTypeButton, globalChartType === 'bar' && styles.activeChartType]} onPress={() => { setGlobalChartType('bar'); setQuestionChartTypes({}); }}>
                            <Ionicons name="bar-chart" size={18} color={globalChartType === 'bar' ? 'white' : '#FF7800'} />
                            <Text style={[styles.chartTypeText, globalChartType === 'bar' && styles.activeChartTypeText]}>Bar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.chartTypeButton, globalChartType === 'line' && styles.activeChartType]} onPress={() => { setGlobalChartType('line'); setQuestionChartTypes({}); }}>
                            <Ionicons name="analytics" size={18} color={globalChartType === 'line' ? 'white' : '#FF7800'} />
                            <Text style={[styles.chartTypeText, globalChartType === 'line' && styles.activeChartTypeText]}>Line</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Question Iteration */}
                {analytics?.questionAnalytics?.map((qa, index) => {
                    const currentType = getQuestionChartType(index);

                    return (
                        <Animated.View key={index} style={[styles.questionCard, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                            <View style={styles.qcHeaderRow}>
                                <View style={styles.qcHeaderLeft}>
                                    <LinearGradient colors={['#FF7800', '#FFD464']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.qcNumberCircle}>
                                        <Text style={styles.qcNumberText}>Q{index + 1}</Text>
                                    </LinearGradient>
                                    <Text style={styles.qcTitle}>{qa.question}</Text>
                                </View>
                            </View>

                            {/* Individual Question Chart Switch */}
                            <View style={styles.miniSwitchContainer}>
                                <TouchableOpacity onPress={() => setQuestionChartType(index, 'pie')} style={[styles.miniBtn, currentType === 'pie' && styles.miniBtnActive]}>
                                    <MaterialIcons name="pie-chart" size={18} color={currentType === 'pie' ? '#fff' : '#FFA07A'} />
                                    <Text style={[styles.miniBtnText, currentType === 'pie' && styles.miniBtnTextActive]}>Pie</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => setQuestionChartType(index, 'bar')} style={[styles.miniBtn, currentType === 'bar' && styles.miniBtnActive]}>
                                    <MaterialIcons name="insert-chart" size={18} color={currentType === 'bar' ? '#fff' : '#FFA07A'} />
                                    <Text style={[styles.miniBtnText, currentType === 'bar' && styles.miniBtnTextActive]}>Bar</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => setQuestionChartType(index, 'line')} style={[styles.miniBtn, currentType === 'line' && styles.miniBtnActive]}>
                                    <MaterialIcons name="show-chart" size={18} color={currentType === 'line' ? '#fff' : '#FFA07A'} />
                                    <Text style={[styles.miniBtnText, currentType === 'line' && styles.miniBtnTextActive]}>Line</Text>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.chartContainer}>
                                {qa.type.includes('rating') || qa.type.includes('scale') ? renderRatingChart(qa.chartData, qa.averageRating) :
                                    currentType === 'pie' ? renderPieChart(qa.chartData) :
                                        currentType === 'bar' ? renderBarChart(qa.chartData) :
                                            renderLineChart(qa.chartData)}
                            </View>

                            <View style={styles.responseCount}>
                                <MaterialCommunityIcons name="account-group" size={18} color="#888" style={{ marginRight: 6 }} />
                                <Text style={styles.responseText}>{qa.totalResponses} {qa.totalResponses === 1 ? 'response recorded' : 'responses recorded'}</Text>
                            </View>
                        </Animated.View>
                    );
                })}

                {/* Action Buttons */}
                <View style={styles.actionButtonsContainer}>
                    <TouchableOpacity onPress={exportResponsesCSV} style={styles.actionBtn}>
                        <LinearGradient colors={['#4CAF50', '#2E7D32']} style={styles.actionGradient}>
                            <MaterialCommunityIcons name="file-excel-box" size={24} color="white" />
                            <Text style={styles.actionBtnText}>Download CSV Data</Text>
                        </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity onPress={exportToPowerBI} style={styles.actionBtn}>
                        <LinearGradient colors={['#0A2540', '#1C4066']} style={styles.actionGradient}>
                            <MaterialCommunityIcons name="chart-bar-stacked" size={24} color="white" />
                            <Text style={styles.actionBtnText}>Export to Power BI</Text>
                        </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity onPress={deleteSurvey} style={styles.actionBtn}>
                        <LinearGradient colors={['#FF5252', '#D32F2F']} style={styles.actionGradient}>
                            <MaterialCommunityIcons name="trash-can-outline" size={24} color="white" />
                            <Text style={styles.actionBtnText}>{deleteLoading ? 'Deleting...' : 'Delete Survey Permanently'}</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FAFAFA' },
    header: {
        paddingTop: Platform.OS === 'ios' ? 40 : StatusBar.currentHeight + 10,
        paddingHorizontal: 20, paddingBottom: 25,
        borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
        elevation: 8, shadowColor: '#FF7800', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8
    },
    headerContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    backButton: { padding: 5 },
    headerTitle: { fontSize: 24, fontWeight: '800', color: '#fff', flex: 1, textAlign: 'center', letterSpacing: 0.5 },
    content: { flex: 1, paddingTop: 10 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAFAFA' },
    loadingText: { marginTop: 15, fontSize: 16, color: '#FF7800', fontWeight: 'bold' },

    mainCard: {
        backgroundColor: 'white', marginHorizontal: 16, marginTop: 10, marginBottom: 20, padding: 22, borderRadius: 20,
        borderWidth: 1, borderColor: '#FFF3E0',
        shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 4
    },
    surveyTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    surveyTitle: { fontSize: 24, fontWeight: '800', color: '#1A1A1A', flex: 1, marginRight: 10 },
    surveyDescription: { fontSize: 15, color: '#666', marginBottom: 25, lineHeight: 22 },

    statsGrid: { flexDirection: 'row', justifyContent: 'space-between' },
    statBox: { alignItems: 'center', flex: 1 },
    iconCircle: { width: 46, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    statValue: { fontSize: 22, fontWeight: '800', color: '#333' },
    statLabel: { fontSize: 13, color: '#888', marginTop: 3, fontWeight: '600' },

    globalToggleContainer: { marginHorizontal: 16, marginBottom: 20 },
    globalToggleLabel: { fontSize: 14, fontWeight: '700', color: '#888', marginBottom: 8, marginLeft: 5, textTransform: 'uppercase', letterSpacing: 0.5 },
    chartTypeSelector: {
        flexDirection: 'row', backgroundColor: 'white',
        borderRadius: 14, padding: 4, elevation: 3, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 5,
        borderWidth: 1, borderColor: '#FFF3E0'
    },
    chartTypeButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 10 },
    activeChartType: { backgroundColor: '#FF7800' },
    chartTypeText: { marginLeft: 8, fontSize: 15, fontWeight: '700', color: '#FF7800' },
    activeChartTypeText: { color: 'white' },

    questionCard: {
        backgroundColor: 'white', marginHorizontal: 16, marginBottom: 20, borderRadius: 20, padding: 22,
        borderWidth: 1, borderColor: '#FFF3E0',
        shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 4
    },
    qcHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 15 },
    qcHeaderLeft: { flexDirection: 'row', flex: 1, alignItems: 'center' },
    qcNumberCircle: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    qcNumberText: { color: '#fff', fontSize: 15, fontWeight: '800' },
    qcTitle: { fontSize: 18, fontWeight: '700', color: '#222', flex: 1, lineHeight: 24 },

    miniSwitchContainer: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: '#FFF3E0', borderRadius: 8, padding: 3, marginBottom: 15 },
    miniBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
    miniBtnActive: { backgroundColor: '#FF7800' },
    miniBtnText: { marginLeft: 4, fontSize: 12, fontWeight: '700', color: '#FFA07A' },
    miniBtnTextActive: { color: '#fff' },

    chartContainer: { alignItems: 'center', marginVertical: 10 },
    noDataContainer: { height: 160, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAFAFA', width: '100%', borderRadius: 12 },
    noDataText: { fontSize: 15, color: '#999', fontStyle: 'italic', fontWeight: '500' },

    responseCount: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 15, paddingTop: 15, borderTopWidth: 1, borderTopColor: '#F5F5F5' },
    responseText: { fontSize: 14, color: '#888', fontWeight: '600' },

    averageRatingContainer: { backgroundColor: '#FFF9E6', paddingVertical: 12, paddingHorizontal: 20, borderRadius: 15, alignSelf: 'center', marginBottom: 15, borderWidth: 1, borderColor: '#FFE8B3' },
    averageRatingText: { fontSize: 16, fontWeight: '800', color: '#FF9800' },

    actionButtonsContainer: { marginHorizontal: 16, marginTop: 10, marginBottom: 20 },
    actionBtn: { borderRadius: 14, overflow: 'hidden', marginBottom: 15, elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 6 },
    actionGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
    actionBtnText: { marginLeft: 10, fontSize: 16, fontWeight: '800', color: 'white', letterSpacing: 0.5 },
});

export default SurveyAnalyticsScreen;
