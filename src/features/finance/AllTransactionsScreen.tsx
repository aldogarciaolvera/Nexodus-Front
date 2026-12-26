import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Platform, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../utils/ThemeContext';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { ThemeColors } from '../../utils/theme';
import { FinanceService, FinanceTransaction } from '../../services/finance.service';
import { CategoryService, Category } from '../../services/category.service';
import { ActionSheet } from '../../components/ActionSheet';
import { TransactionModal } from './components/TransactionModal';
import { TransactionDetailsModal } from './components/TransactionDetailsModal';
import { Skeleton } from '../../components/Skeleton';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../services/queryKeys';
import { useAlertStore, AlertState } from '../../store/alertStore';

const IncomeIcon = ({ color }: { color: string }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.5}>
    <Rect x="2" y="6" width="20" height="12" rx="2" />
    <Circle cx="12" cy="12" r="2" />
    <Path d="M6 12h.01M18 12h.01" />
  </Svg>
);

const ExpenseIcon = ({ color }: { color: string }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.5}>
    <Path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
  </Svg>
);

export const AllTransactionsScreen = () => {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation();
  const showAlert = useAlertStore((state: AlertState) => state.showAlert);
  
  const queryClient = useQueryClient();

  const { data: transactions = [], isLoading: loadingTx } = useQuery({
    queryKey: queryKeys.finance.transactions,
    queryFn: FinanceService.getAll,
  });

  const { data: categories = [], isLoading: loadingCat } = useQuery({
    queryKey: queryKeys.finance.categories,
    queryFn: CategoryService.getAll,
  });

  const loading = loadingTx || loadingCat;

  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);
  const [actionTransaction, setActionTransaction] = useState<FinanceTransaction | null>(null);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [filter, setFilter] = useState<string>('all');

  const deleteMutation = useMutation({
    mutationFn: (id: string) => FinanceService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.transactions });
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.summary });
      showAlert('Eliminado', 'La transacción fue eliminada', 'success');
    },
    onError: (err: Error) => {
      showAlert('Error', err.message || 'No se pudo eliminar la transacción', 'error');
    }
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(Math.abs(val));
  };
  
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      if (filter === 'all') return true;
      if (filter === 'Tarjeta' || filter === 'Efectivo') return t.paymentMethod === filter;
      return t.categoryId === filter;
    });
  }, [transactions, filter]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={theme.colors.text} strokeWidth={2}>
            <Path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </Svg>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Todos los movimientos</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity 
            style={[styles.filterPill, filter === 'all' && styles.filterPillActive]} 
            onPress={() => setFilter('all')}
          >
            <Text style={[styles.filterPillText, filter === 'all' && styles.filterPillTextActive]}>Todas</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.filterPill, filter === 'Tarjeta' && styles.filterPillActive]} 
            onPress={() => setFilter('Tarjeta')}
          >
            <Text style={[styles.filterPillText, filter === 'Tarjeta' && styles.filterPillTextActive]}>Tarjeta</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.filterPill, filter === 'Efectivo' && styles.filterPillActive]} 
            onPress={() => setFilter('Efectivo')}
          >
            <Text style={[styles.filterPillText, filter === 'Efectivo' && styles.filterPillTextActive]}>Efectivo</Text>
          </TouchableOpacity>
          {categories.map(c => (
            <TouchableOpacity 
              key={c.id}
              style={[styles.filterPill, filter === c.id && styles.filterPillActive]} 
              onPress={() => setFilter(c.id!)}
            >
              <Text style={[styles.filterPillText, filter === c.id && styles.filterPillTextActive]}>{c.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.list}>
            {[1, 2, 3, 4, 5].map((key) => (
              <View key={key} style={styles.transactionItem}>
                <Skeleton width={40} height={40} borderRadius={12} style={{ marginRight: 16 }} />
                <View style={styles.detailsContainer}>
                  <Skeleton width={120} height={14} borderRadius={4} style={{ marginBottom: 4 }} />
                  <Skeleton width={80} height={10} borderRadius={2} />
                </View>
                <View style={styles.amountContainer}>
                  <Skeleton width={60} height={14} borderRadius={4} />
                </View>
              </View>
            ))}
          </View>
        ) : filteredTransactions.length === 0 ? (
          <Text style={styles.emptyText}>No hay movimientos registrados.</Text>
        ) : (
          <View style={styles.list}>
            {filteredTransactions.map(item => {
              const isIncome = item.transactionType === 'Ingreso' || item.transactionType === 'Income';
              const categoryName = item.category || categories.find(c => c.id === item.categoryId)?.name || 'Sin Categoría';
              
              return (
                <TouchableOpacity 
                  key={item.id} 
                  style={styles.transactionItem}
                  onPress={() => {
                    setActionTransaction(item);
                    setDetailsModalVisible(true);
                  }}
                  onLongPress={() => {
                    setActionTransaction(item);
                    setActionSheetVisible(true);
                  }}
                  delayLongPress={300}
                  activeOpacity={0.8}
                >
                  <View style={styles.iconContainer}>
                    {isIncome ? <IncomeIcon color={theme.colors.neonCyan} /> : <ExpenseIcon color={theme.colors.slate300} />}
                  </View>
                  <View style={styles.detailsContainer}>
                    <Text style={styles.title} numberOfLines={1}>{categoryName}</Text>
                    <Text style={styles.subText}>{formatDate(item.transactionDate)}</Text>
                  </View>
                  <View style={styles.amountContainer}>
                    <Text style={[
                      styles.amount,
                      isIncome && { color: theme.colors.neonCyan }
                    ]}>
                      {isIncome ? '+' : '-'}{formatCurrency(item.amount)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      <ActionSheet
        visible={actionSheetVisible}
        onClose={() => setActionSheetVisible(false)}
        title="Opciones de Movimiento"
        subtitle={actionTransaction ? '¿Qué deseas hacer con este movimiento?' : ''}
        options={[
          {
            label: 'Editar',
            onPress: () => {
              if (actionTransaction) {
                setEditModalVisible(true);
              }
            }
          },
          {
            label: 'Eliminar',
            destructive: true,
            onPress: () => {
              setConfirmDeleteVisible(true);
            }
          }
        ]}
      />

      <ActionSheet
        visible={confirmDeleteVisible}
        onClose={() => setConfirmDeleteVisible(false)}
        title="Confirmar Eliminación"
        subtitle={actionTransaction ? '¿Estás seguro que deseas eliminar este movimiento?' : ''}
        options={[
          {
            label: 'Sí, Eliminar',
            destructive: true,
            onPress: () => {
              if (!actionTransaction) return;
              deleteMutation.mutate(actionTransaction.id);
            }
          }
        ]}
      />

      <TransactionModal 
        visible={editModalVisible} 
        onClose={() => setEditModalVisible(false)}
        categories={categories}
        transactions={transactions}
        editingTransaction={actionTransaction}
      />

      <TransactionDetailsModal
        visible={detailsModalVisible}
        onClose={() => setDetailsModalVisible(false)}
        transaction={actionTransaction}
        categories={categories}
      />
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.obsidian,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderGlow,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontFamily: 'Geist_500Medium',
    fontSize: 18,
    color: colors.text,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
  },
  filterScroll: {
    gap: 8,
    paddingBottom: 8,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.borderGlow,
  },
  filterPillActive: {
    borderColor: colors.neonCyan,
    backgroundColor: 'rgba(0, 240, 255, 0.1)',
  },
  filterPillText: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    color: colors.slate400,
  },
  filterPillTextActive: {
    color: colors.neonCyan,
  },
  list: {
    gap: 16,
  },
  emptyText: {
    fontFamily: 'Geist_400Regular',
    color: colors.slate400,
    textAlign: 'center',
    marginTop: 40,
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderGlow,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  detailsContainer: {
    flex: 1,
    marginRight: 12,
  },
  title: {
    fontFamily: 'Geist_500Medium',
    fontSize: 14,
    color: colors.text,
    marginBottom: 4,
  },
  subText: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 9,
    color: colors.slate400,
  },
  amountContainer: {
    justifyContent: 'center',
  },
  amount: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 14,
    color: colors.text,
  },
});
