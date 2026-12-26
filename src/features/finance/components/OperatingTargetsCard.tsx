import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../../../utils/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { ThemeColors } from '../../../utils/theme';
import { FinanceTransaction, FinanceService } from '../../../services/finance.service';
import { Category, CategoryService } from '../../../services/category.service';
import { ActionSheet } from '../../../components/ActionSheet';
import { CategoryModal } from './CategoryModal';
import { CategoryDetailsModal } from './CategoryDetailsModal';
import { Skeleton } from '../../../components/Skeleton';
import { useNavigation } from '@react-navigation/native';
import { AppNavigationProp } from '../../../utils/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../../services/queryKeys';
import { useAlertStore, AlertState } from '../../../store/alertStore';

interface OperatingTargetsCardProps {
  transactions?: FinanceTransaction[];
  categories?: Category[];
  loading?: boolean;
}

export const OperatingTargetsCard = ({ transactions = [], categories = [], loading = false }: OperatingTargetsCardProps) => {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const showAlert = useAlertStore((state: AlertState) => state.showAlert);

  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const [actionCategory, setActionCategory] = useState<Category | null>(null);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  
  const queryClient = useQueryClient();

  const targets = useMemo(() => {
    return categories.map((cat, index) => {
      // Sum all 'Gasto' transactions for this category in the current month
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      const spent = transactions
        .filter(t => {
          if ((t.transactionType !== 'Gasto' && t.transactionType !== 'Expense') || t.categoryId !== cat.id || !t.transactionDate) return false;
          const tDate = new Date(t.transactionDate);
          return tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear;
        })
        .reduce((sum, t) => sum + t.amount, 0);

      const income = transactions
        .filter(t => {
          if ((t.transactionType !== 'Ingreso' && t.transactionType !== 'Income') || t.categoryId !== cat.id || !t.transactionDate) return false;
          const tDate = new Date(t.transactionDate);
          return tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear;
        })
        .reduce((sum, t) => sum + t.amount, 0);

      // Colors to cycle through
      const colors = [theme.colors.neonCyan, theme.colors.warning, theme.colors.error, theme.colors.success];
      
      return {
        id: cat.id,
        label: cat.name,
        sub: cat.description || '',
        value: spent,
        income: income,
        total: cat.monthlyLimit || 0,
        color: colors[index % colors.length],
      };
    })
    .sort((a, b) => b.value - a.value); // Sort by highest spend
  }, [transactions, categories, theme.colors]);

  const navigation = useNavigation<AppNavigationProp>();

  const deleteCategoryMutation = useMutation({
    mutationFn: async (categoryId: string) => {
      const catTxs = transactions.filter(t => t.categoryId === categoryId);
      await Promise.all(catTxs.map(t => FinanceService.delete(t.id!)));
      await CategoryService.delete(categoryId);
    },
    onMutate: async (categoryId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.finance.categories });
      await queryClient.cancelQueries({ queryKey: queryKeys.finance.transactions });

      const previousCategories = queryClient.getQueryData(queryKeys.finance.categories);
      const previousTransactions = queryClient.getQueryData(queryKeys.finance.transactions);

      queryClient.setQueryData<Category[]>(queryKeys.finance.categories, (old) => old?.filter((c) => c.id !== categoryId));
      queryClient.setQueryData<FinanceTransaction[]>(queryKeys.finance.transactions, (old) => old?.filter((t) => t.categoryId !== categoryId));

      return { previousCategories, previousTransactions };
    },
    onError: (err, variables, context) => {
      queryClient.setQueryData(queryKeys.finance.categories, context?.previousCategories);
      queryClient.setQueryData(queryKeys.finance.transactions, context?.previousTransactions);
      showAlert('Error', 'No se pudo eliminar la categoría', 'error');
    },
    onSuccess: () => {
      showAlert('Eliminado', 'Categoría eliminada con éxito', 'success');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.categories });
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.transactions });
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.summary });
    }
  });

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>ASIGNACIONES</Text>
          <Text style={styles.title}>Restricciones de Mes</Text>
        </View>
      </View>

      <View style={styles.list}>
        {loading ? (
          <View style={{ gap: 20 }}>
            {[1, 2, 3].map((key) => (
              <View key={key}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Skeleton width={120} height={14} borderRadius={4} />
                  <Skeleton width={80} height={14} borderRadius={4} />
                </View>
                <Skeleton width={'100%'} height={6} borderRadius={3} />
              </View>
            ))}
          </View>
        ) : targets.length === 0 ? (
          <Text style={{ color: theme.colors.slate400, fontFamily: 'JetBrainsMono_400Regular', textAlign: 'center' }}>No targets found</Text>
        ) : (
          targets.map((item, index) => {
            const netAmount = item.income - item.value;
            let amountColor = theme.colors.text;
            let displayAmountText = `$${Math.abs(netAmount).toFixed(2)}`;
            
            if (netAmount > 0) {
              amountColor = theme.colors.success;
            } else if (netAmount < 0) {
              amountColor = theme.colors.error;
              displayAmountText = `-$${Math.abs(netAmount).toFixed(2)}`;
            }

            return (
              <TouchableOpacity 
                key={item.id || index} 
                style={styles.listItem}
                activeOpacity={0.8}
                onPress={() => {
                  const cat = categories.find(c => c.id === item.id);
                  if (cat) {
                    setActionCategory(cat);
                    setDetailsModalVisible(true);
                  }
                }}
                onLongPress={() => {
                  const cat = categories.find(c => c.id === item.id);
                  if (cat) {
                    setActionCategory(cat);
                    setActionSheetVisible(true);
                  }
                }}
                delayLongPress={300}
              >
                <View style={styles.itemHeader}>
                  <View style={styles.itemLabelRow}>
                    <View style={[styles.dot, { backgroundColor: item.color }]} />
                    <Text style={[styles.itemLabel, netAmount < 0 && { color: theme.colors.error }]} numberOfLines={1}>{item.label}</Text>
                  </View>
                  <View style={styles.amountContainer}>
                    <Text style={[styles.amountValue, { color: amountColor }]}>{displayAmountText}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>

      <CategoryModal
        visible={categoryModalVisible}
        onClose={() => setCategoryModalVisible(false)}
        editingCategory={editingCategory}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: queryKeys.finance.categories });
          queryClient.invalidateQueries({ queryKey: queryKeys.finance.summary });
        }}
      />

      <CategoryDetailsModal
        visible={detailsModalVisible}
        onClose={() => setDetailsModalVisible(false)}
        category={actionCategory}
        transactions={transactions}
      />

      <ActionSheet
        visible={actionSheetVisible}
        onClose={() => setActionSheetVisible(false)}
        title="Opciones de Categoría"
        subtitle={actionCategory ? `¿Qué deseas hacer con "${actionCategory.name}"?` : ''}
        options={[
          {
            label: 'Editar',
            onPress: () => {
              if (actionCategory) {
                setEditingCategory(actionCategory);
                setCategoryModalVisible(true);
              }
            }
          },
          {
            label: 'Eliminar',
            destructive: true,
            onPress: () => {
              if (!actionCategory) return;
              const catToDelete = actionCategory;
              showAlert({
                title: 'Confirmar Eliminación',
                message: `¿Estás seguro que deseas eliminar "${catToDelete.name}"?`,
                type: 'error',
                buttons: [
                  { text: 'Cancelar', style: 'cancel' },
                  { 
                    text: 'Eliminar', 
                    style: 'destructive', 
                    onPress: () => deleteCategoryMutation.mutate(catToDelete.id!) 
                  }
                ]
              });
            }
          }
        ]}
      />
    </View>
  );
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderGlow,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  kicker: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 9,
    color: colors.slate400,
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: {
    fontFamily: 'Geist_500Medium',
    fontSize: 16,
    color: colors.text,
  },
  iconBtn: {
    padding: 8,
    backgroundColor: colors.borderGlow,
    borderRadius: 8,
  },
  list: {
    gap: 20,
  },
  listItem: {},
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  itemLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 10,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginRight: 8,
  },
  itemLabel: {
    fontFamily: 'Geist_400Regular',
    fontSize: 13,
    color: colors.text,
    marginRight: 4,
  },
  itemSub: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    color: colors.slate500,
    flexShrink: 1,
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  amountValue: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 13,
    color: colors.text,
  },
  amountTotal: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    color: colors.slate400,
  },
  progressTrack: {
    height: 6,
    backgroundColor: colors.borderGlow,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
});
