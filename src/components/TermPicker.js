import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const TERM_ORDER = { 'Term 1': 1, 'Term 2': 2, 'Term 3': 3 };

export default function TermPicker({ terms, value, onChange, label = 'Academic term', optional = false }) {
  const [open, setOpen] = useState(false);
  const [expandedYear, setExpandedYear] = useState('');
  const groups = useMemo(() => {
    const years = [...new Set(terms.map(term => String(term.academic_year)))].sort((a, b) => b.localeCompare(a));
    return years.map(year => ({
      year,
      terms: terms
        .filter(term => String(term.academic_year) === year)
        .sort((a, b) => (TERM_ORDER[a.term_name] || 99) - (TERM_ORDER[b.term_name] || 99)),
    }));
  }, [terms]);
  const selected = terms.find(term => String(term.term_id) === String(value));
  const selectedLabel = selected ? `${selected.academic_year} · ${selected.term_name}` : optional ? 'No term selected' : 'Choose a term';

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && selected) setExpandedYear(String(selected.academic_year));
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}{optional ? ' (optional)' : ''}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={toggleOpen}
        style={styles.valueButton}
      >
        <View style={styles.valueTextWrap}>
          <Text style={[styles.valueText, !selected && !optional && styles.placeholder]}>{selectedLabel}</Text>
          {selected && <Text style={styles.dateText}>{String(selected.start_date).slice(0, 10)} – {String(selected.end_date).slice(0, 10)}</Text>}
        </View>
        <Text style={styles.chevron}>{open ? '▴' : '▾'}</Text>
      </TouchableOpacity>

      {open && <View style={styles.menu}>
        {optional && <TouchableOpacity
          accessibilityRole="button"
          onPress={() => { onChange(''); setOpen(false); }}
          style={styles.termOption}
        >
          <Text style={styles.termName}>No term selected</Text>
        </TouchableOpacity>}
        {groups.map(group => <View key={group.year} style={styles.group}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded: expandedYear === group.year }}
            onPress={() => setExpandedYear(current => current === group.year ? '' : group.year)}
            style={styles.groupHeader}
          >
            <Text style={styles.groupTitle}>Academic year {group.year}</Text>
            <Text style={styles.groupMeta}>{group.terms.length} terms · {expandedYear === group.year ? '−' : '+'}</Text>
          </TouchableOpacity>
          {expandedYear === group.year && group.terms.map(term => {
            const chosen = String(term.term_id) === String(value);
            return <TouchableOpacity
              key={term.term_id}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              onPress={() => { onChange(String(term.term_id)); setOpen(false); }}
              style={[styles.termOption, chosen && styles.termSelected]}
            >
              <View style={styles.termTextWrap}>
                <Text style={[styles.termName, chosen && styles.termNameSelected]}>{term.term_name}{Number(term.is_current) ? ' · Current' : ''}</Text>
                <Text style={styles.dateText}>{String(term.start_date).slice(0, 10)} – {String(term.end_date).slice(0, 10)}</Text>
              </View>
              {chosen && <Text style={styles.check}>✓</Text>}
            </TouchableOpacity>;
          })}
        </View>)}
        {groups.length === 0 && <Text style={styles.noTerms}>No academic terms have been added yet.</Text>}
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
  dateText: { color: '#6b7788', fontSize: 12, marginTop: 3 },
  chevron: { color: '#176b5b', fontSize: 20, paddingLeft: 12 },
  menu: { marginTop: 6, borderWidth: 1, borderColor: '#dce4e8', borderRadius: 10, backgroundColor: '#fff', overflow: 'hidden' },
  group: { borderBottomWidth: 1, borderBottomColor: '#edf0f3' },
  groupHeader: { minHeight: 48, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f5f8f7' },
  groupTitle: { color: '#163b37', fontSize: 15, fontWeight: '700' },
  groupMeta: { color: '#667386', fontSize: 12 },
  termOption: { minHeight: 50, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#f0f2f4' },
  termSelected: { backgroundColor: '#e6f3ef' },
  termTextWrap: { flex: 1 },
  termName: { color: '#354253', fontSize: 14, fontWeight: '600' },
  termNameSelected: { color: '#176b5b' },
  check: { color: '#176b5b', fontWeight: '700' },
  noTerms: { color: '#8490a3', fontSize: 13, paddingHorizontal: 13, paddingVertical: 12 },
});
