import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../../../utils/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { ThemeColors } from '../../../utils/theme';
import { useQuery } from '@tanstack/react-query';
import { FinanceService } from '../../../services/finance.service';
import { CategoryService } from '../../../services/category.service';
import { Skeleton } from '../../../components/Skeleton';
import { AppNavigationProp } from '../../../utils/navigation';
import { useCarouselNavStore } from '../../../store/carouselNavStore';
import { queryKeys } from '../../../services/queryKeys';

export const FinanceCard = () => {
  const navigation = useNavigation<AppNavigationProp>();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: queryKeys.finance.summary,
    queryFn: FinanceService.getSummary,
  });

  const { data: categories = [], isLoading: loadingCategories } = useQuery({
    queryKey: queryKeys.finance.categories,
    queryFn: CategoryService.getAll,
  });

  const { data: transactions = [], isLoading: loadingTransactions } = useQuery({
    queryKey: queryKeys.finance.transactions,
    queryFn: FinanceService.getAll,
  });

  const isLoading = loadingSummary || loadingCategories || loadingTransactions;

  const totalSpent = summary?.totalExpense || 0;
  const remaining = (summary?.totalIncome || 0) - totalSpent;
  const isNegative = remaining < 0;

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = today - 86400000;

  let spentToday = 0;
  let spentYesterday = 0;
  let currentMonthSpent = 0;

  transactions.forEach(t => {
    if ((t.transactionType === 'Gasto' || t.transactionType === 'Expense') && t.transactionDate) {
      const tDate = new Date(t.transactionDate);
      const tTime = tDate.getTime();
      
      if (tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear) {
        currentMonthSpent += t.amount;
      }
      
      if (tTime >= today) {
        spentToday += t.amount;
      } else if (tTime >= yesterday && tTime < today) {
        spentYesterday += t.amount;
      }
    }
  });

  const maxDaily = Math.max(spentToday, spentYesterday, 1);

  return (
    <TouchableOpacity 
      style={styles.card}
      activeOpacity={0.8}
      onPress={() => useCarouselNavStore.getState().navigateToTab('Money')}
    >
      <View>
        <View style={styles.header}>
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={theme.colors.neonCyan} strokeWidth={1.8}>
            <Path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </Svg>
          <Text style={styles.headerTitle} numberOfLines={1}>Finanzas</Text>
        </View>
        
        {isLoading ? (
          <Skeleton width={100} height={14} style={{ marginTop: 20 }} />
        ) : (
          <Text style={styles.spentText}>
            Gastado (Mes): <Text style={styles.spentValue}>${currentMonthSpent.toFixed(2)}</Text>
          </Text>
        )}
      </View>

      {isLoading ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 4 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <Skeleton width={16} height={28} />
            <Skeleton width={16} height={44} />
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Skeleton width={50} height={16} />
            <Skeleton width={40} height={10} />
          </View>
        </View>
      ) : (
        <View style={styles.chartRow}>
          <View style={styles.barsContainer}>
            <View style={styles.barColumn}>
              <View style={[styles.bar, styles.barInactive, { height: Math.max((spentYesterday / maxDaily) * 44, 4) }]} />
              <Text style={styles.barLabel}>Ayer</Text>
            </View>
            <View style={styles.barColumn}>
              <View style={[styles.bar, styles.barActive, { height: Math.max((spentToday / maxDaily) * 44, 4) }]}>
                <View style={styles.barGlow} />
              </View>
              <Text style={styles.barLabel}>Hoy</Text>
            </View>
          </View>
          
          <View style={styles.remainingContainer}>
            <Text style={[styles.remainingValue, isNegative && { color: theme.colors.error }]}>${remaining.toFixed(2)}</Text>
            <Text style={[styles.remainingLabel, isNegative && { color: theme.colors.error }]}>(Restante)</Text>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.borderGlow,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 10,
    letterSpacing: 0.5,
    color: colors.mutedText,
    textTransform: 'uppercase',
    fontFamily: 'JetBrainsMono_500Medium',
    flex: 1,
  },
  spentText: {
    fontSize: 12,
    color: colors.white,
    letterSpacing: -0.5,
    marginBottom: 8,
    fontFamily: 'Geist_500Medium',
  },
  spentValue: {
    color: colors.slate200,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 12,
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingBottom: 2,
  },
  barColumn: {
    alignItems: 'center',
  },
  bar: {
    width: 16,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  barActive: {
    height: 44,
    backgroundColor: 'rgba(0, 240, 255, 0.25)',
    borderColor: 'rgba(0, 240, 255, 0.5)',
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  barGlow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    top: 0,
    backgroundColor: 'rgba(0, 240, 255, 0.2)',
  },
  barInactive: {
    height: 28,
    backgroundColor: colors.surfaceLight,
    borderColor: colors.borderGlow,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  barLabel: {
    fontSize: 8.5,
    color: colors.slate400,
    marginTop: 4,
    fontFamily: 'Geist_400Regular',
  },
  remainingContainer: {
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
  },
  remainingValue: {
    fontSize: 12,
    color: colors.neonCyan,
    letterSpacing: -0.5,
    fontFamily: 'JetBrainsMono_500Medium',
  },
  remainingLabel: {
    fontSize: 8.5,
    color: colors.mutedText,
    letterSpacing: 0.5,
    fontFamily: 'Geist_400Regular',
  },
});
