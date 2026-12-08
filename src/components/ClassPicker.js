import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const LEVELS = ['Nursery', 'Primary', 'Secondary'];

export default function ClassPicker({ classes, value, onChange, label = 'Class', optional = false }) {
  const [open, setOpen] = useState(false);
  const [expandedLevel, setExpandedLevel] = useState('');
  const groups = useMemo(() => LEVELS.map(level => ({
    level,
    classes: classes.filter(item => item.school_level === level),
  })), [classes]);
  const selected = classes.find(item => String(item.class_id) === String(value));
  const selectedLabel = selected
    ? `${selected.class_name}${selected.stream ? ` · ${selected.stream}` : ''}`
    : optional ? 'No class assigned' : 'Choose a class';

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && selected) setExpandedLevel(selected.school_level);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={toggleOpen}
        style={styles.valueButton}
      >
        <View style={styles.valueTextWrap}>
          <Text style={[styles.valueText, !selected && !optional && styles.placeholder]}>{selectedLabel}</Text>
          {selected && <Text style={styles.levelText}>{selected.school_level}</Text>}
        </View>
        <Text style={styles.chevron}>{open ? '▴' : '▾'}</Text>
      </TouchableOpacity>

      {open && <View style={styles.menu}>
        {optional && <TouchableOpacity
          accessibilityRole="button"
          onPress={() => { onChange('', null); setOpen(false); }}
          style={styles.emptyOption}
        >
          <Text style={styles.className}>No class assigned</Text>
        </TouchableOpacity>}
        {groups.map(group => <View key={group.level} style={styles.group}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded: expandedLevel === group.level }}
            onPress={() => setExpandedLevel(current => current === group.level ? '' : group.level)}
            style={styles.groupHeader}
          >
            <Text style={styles.groupTitle}>{group.level}</Text>
            <Text style={styles.groupMeta}>{group.classes.length} {group.classes.length === 1 ? 'class' : 'classes'} · {expandedLevel === group.level ? '−' : '+'}</Text>
          </TouchableOpacity>
          {expandedLevel === group.level && (group.classes.length
            ? group.classes.map(item => {
              const chosen = String(item.class_id) === String(value);
              return <TouchableOpacity
                key={item.class_id}
                accessibilityRole="button"
                accessibilityState={{ selected: chosen }}
                onPress={() => { onChange(String(item.class_id), item); setOpen(false); }}
                style={[styles.classOption, chosen && styles.classSelected]}
              >
                <Text style={[styles.className, chosen && styles.classNameSelected]}>{item.class_name}{item.stream ? ` · ${item.stream}` : ''}</Text>
                {chosen && <Text style={styles.check}>✓</Text>}
              </TouchableOpacity>;
            })
            : <Text style={styles.noClasses}>No classes added under {group.level}.</Text>)}
        </View>)}
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 13 },
  label: { color: '#354253', fontSize: 14, fontWeight: '600', marginBottom: 6 },
  valueButton: { minHeight: 50, borderWidth: 1, borderColor: '#cbd4dd', borderRadius: 9, backgroundColor: '#fff', paddingHorizontal: 13, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  valueTextWrap: { flex: 1 },
  valueText: { color: '#1f2b37', fontSize: 16, fontWeight: '600' },
  placeholder: { color: '#8490a3', fontWeight: '400' },
  levelText: { color: '#6b7788', fontSize: 12, marginTop: 2 },
  chevron: { color: '#176b5b', fontSize: 20, paddingLeft: 12 },
  menu: { marginTop: 6, borderWidth: 1, borderColor: '#dce4e8', borderRadius: 10, backgroundColor: '#fff', overflow: 'hidden' },
  group: { borderBottomWidth: 1, borderBottomColor: '#edf0f3' },
  groupHeader: { minHeight: 48, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f5f8f7' },
  groupTitle: { color: '#163b37', fontSize: 15, fontWeight: '700' },
  groupMeta: { color: '#667386', fontSize: 12 },
  classOption: { minHeight: 44, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#f0f2f4' },
  emptyOption: { minHeight: 44, paddingHorizontal: 13, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: '#edf0f3' },
  classSelected: { backgroundColor: '#e6f3ef' },
  className: { color: '#354253', fontSize: 14 },
  classNameSelected: { color: '#176b5b', fontWeight: '700' },
  check: { color: '#176b5b', fontWeight: '700' },
  noClasses: { color: '#8490a3', fontSize: 13, paddingHorizontal: 20, paddingVertical: 12 },
});
