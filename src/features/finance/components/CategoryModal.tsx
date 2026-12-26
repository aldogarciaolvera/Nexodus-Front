import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useTheme } from '../../../utils/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { logger } from '../../../utils/logger';
import { ThemeColors } from '../../../utils/theme';
import { Category, CategoryService } from '../../../services/category.service';
import { ActionSheet } from '../../../components/ActionSheet';
import { useMutation } from '@tanstack/react-query';
import { useAlertStore, AlertState } from '../../../store/alertStore';
import { useSafeKeyboardScroll } from '../../../hooks/useSafeKeyboardScroll';

interface CategoryModalProps {
  visible: boolean;
  onClose: () => void;
  editingCategory?: Category | null;
  onSuccess?: (savedCategory: Category) => void;
}

export const CategoryModal = ({ visible, onClose, editingCategory, onSuccess }: CategoryModalProps) => {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  
  const [categoryName, setCategoryName] = useState('');
  const [categoryDesc, setCategoryDesc] = useState('');
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const {
    scrollViewRef,
    dynamicContentStyle,
    registerFieldLayout,
    handleFocusKey,
  } = useSafeKeyboardScroll(120, 24);

  const showAlert = useAlertStore((state: AlertState) => state.showAlert);

  useEffect(() => {
    if (visible) {
      if (editingCategory) {
        setCategoryName(editingCategory.name);
        setCategoryDesc(editingCategory.description || '');
        setMonthlyLimit(editingCategory.monthlyLimit ? editingCategory.monthlyLimit.toString() : '');
      } else {
        setCategoryName('');
        setCategoryDesc('');
        setMonthlyLimit('');
      }
    }
  }, [visible, editingCategory]);

  const mutation = useMutation({
    mutationFn: async (data: Parameters<typeof CategoryService.create>[0]) => {
      if (editingCategory) {
        return CategoryService.update(editingCategory.id!, data);
      } else {
        return CategoryService.create(data);
      }
    },
    onSuccess: (savedCat) => {
      if (onSuccess) onSuccess(savedCat);
      onClose();
    },
    onError: (error) => {
      logger.error(error);
      showAlert('Error', 'Fallo al guardar categoría', 'error');
    }
  });

  const handleSave = () => {
    if (!categoryName.trim()) {
      showAlert('Error', 'Ingresa un nombre para la categoría', 'error');
      return;
    }

    const parsedLimit = parseFloat(monthlyLimit) || 0.0;
    
    mutation.mutate({
      name: categoryName,
      description: categoryDesc,
      monthlyLimit: parsedLimit,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay]}>
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose}>
            <TouchableOpacity activeOpacity={1} style={[styles.content, { maxHeight: '90%', flexShrink: 1 }]} onPress={() => {}}>
              <View style={styles.header}>
                <Text style={styles.title}>{editingCategory ? 'Editar Categoría' : 'Nueva Categoría'}</Text>
                <TouchableOpacity 
                  onPress={onClose} 
                  style={styles.closeBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar modal de categoría"
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <Text style={styles.closeText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                ref={scrollViewRef}
                contentContainerStyle={[styles.scrollContainer, dynamicContentStyle]}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets={true}
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
              >

          <View style={styles.inputGroup} onLayout={registerFieldLayout('name')}>
            <Text style={styles.label}>Nombre</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Transporte"
              placeholderTextColor={theme.colors.slate600}
              value={categoryName}
              onChangeText={setCategoryName}
              onFocus={() => handleFocusKey('name', 30)}
            />
          </View>

          <View style={styles.inputGroup} onLayout={registerFieldLayout('desc')}>
            <Text style={styles.label}>Descripción (Opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Ubers, gasolina..."
              placeholderTextColor={theme.colors.slate600}
              value={categoryDesc}
              onChangeText={setCategoryDesc}
              onFocus={() => handleFocusKey('desc', 30)}
            />
          </View>

          <View style={styles.inputGroup} onLayout={registerFieldLayout('limit')}>
            <Text style={styles.label}>Límite Mensual (Opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. 500.00"
              placeholderTextColor={theme.colors.slate600}
              value={monthlyLimit}
              onChangeText={setMonthlyLimit}
              keyboardType="decimal-pad"
              onFocus={() => handleFocusKey('limit', 30)}
            />
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity 
              style={[styles.submitBtn, { flex: 1, backgroundColor: 'transparent', borderColor: theme.colors.borderGlow, borderWidth: 1 }]} 
              activeOpacity={0.8} 
              onPress={onClose} 
              disabled={mutation.isPending}
            >
              <Text style={[styles.submitText, { color: theme.colors.slate300 }]}>CANCELAR</Text>
            </TouchableOpacity>
            
            <View style={{ width: 12 }} />

            <TouchableOpacity 
              style={[styles.submitBtn, { flex: 1 }]} 
              activeOpacity={0.8} 
              onPress={handleSave} 
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <ActivityIndicator color={theme.colors.obsidian} />
              ) : (
                <Text style={styles.submitText}>GUARDAR</Text>
              )}
            </TouchableOpacity>
          </View>
              </ScrollView>
            </TouchableOpacity>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(13, 14, 17, 0.85)',
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContainer: {
    paddingBottom: 16,
  },
  flexArea: {
    flex: 1,
  },
  content: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.borderGlow,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  closeBtn: {
    padding: 8,
  },
  closeText: {
    color: colors.slate400,
    fontSize: 20,
  },
  title: {
    color: colors.white,
    fontFamily: 'Geist_500Medium',
    fontSize: 20,
    textTransform: 'uppercase',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 12,
    color: colors.slate400,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderGlow,
    borderRadius: 12,
    padding: 16,
    color: colors.text,
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 16,
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 12,
  },
  submitBtn: {
    backgroundColor: colors.neonCyan,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  submitText: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 14,
    color: colors.surface,
    letterSpacing: 0.5,
  },
});
