import { formatError } from '../utils/errorHelpers';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, KeyboardAvoidingView, Platform, RefreshControl } from 'react-native';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { CheckSquare, RotateCw, UserCheck, Plus, Trash2, ClipboardList, Check, X, CalendarClock } from 'lucide-react-native';
import { FadeInView } from '../components/FadeInView';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { EmptyState } from '../components/EmptyState';
import { FilterChips } from '../components/FilterChips';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { EVERY_DAY, nextTaskRotationDate, rotateFromMember, WEEKDAYS, WEEKENDS } from '../services/taskRotation';

const TASK_TEMPLATES = ['Kitchen cleanup', 'Bathroom cleaning', 'Trash & recycling', 'Water refill', 'Grocery run'];
const SCHEDULE_PRESETS = [
  { label: 'Every day', days: EVERY_DAY },
  { label: 'Weekdays', days: WEEKDAYS },
  { label: 'Weekends', days: WEEKENDS },
];
const TURN_DURATIONS = [1, 2, 3, 7];

export const TasksScreen: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const tasks = useBillTurnStore((state) => state.tasks);
  const members = useBillTurnStore((state) => state.members);
  const currentMember = useBillTurnStore((state) => state.currentMember);
  const completeTaskTurn = useBillTurnStore((state) => state.completeTaskTurn);
  const addTask = useBillTurnStore((state) => state.addTask);
  const deleteTask = useBillTurnStore((state) => state.deleteTask);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [daysPerTurn, setDaysPerTurn] = useState('1');
  const [showAddForm, setShowAddForm] = useState(false);
  const [activeDays, setActiveDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [startingMemberId, setStartingMemberId] = useState<string | null>(null);
  const [taskView, setTaskView] = useState<'all' | 'mine'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  }, []);

  const eligibleIds=useMemo(()=>new Set(members.filter(m=>m.isActive&&!m.homeMode&&!m.removedAt).map(m=>m.id)),[members]);
  React.useEffect(()=>{
    setSelectedMemberIds(ids=>ids.every(id=>eligibleIds.has(id))?ids:ids.filter(id=>eligibleIds.has(id)));
    setStartingMemberId(id=>id&&eligibleIds.has(id)?id:null);
  },[eligibleIds]);
  const handleCreateTask = async () => {
    if (!newTaskTitle.trim()) return;
    const rotationIds = selectedMemberIds.filter(id=>eligibleIds.has(id));
    if (rotationIds.length === 0) {
      Alert.alert('No active members', 'You need at least one active member to create a task rotation.');
      return;
    }
    try {
      await addTask(newTaskTitle.trim(), rotateFromMember(rotationIds, startingMemberId), Math.max(1, parseInt(daysPerTurn) || 1), activeDays);
      setNewTaskTitle('');
      setDaysPerTurn('1');
      setActiveDays(EVERY_DAY);
      setStartingMemberId(null);
      setShowAddForm(false);
    } catch (error: any) {
      Alert.alert('Could not create rotation', formatError(error));
    }
  };

  const toggleParticipant = (memberId: string) => {
    const nextIds = selectedMemberIds.includes(memberId)
      ? selectedMemberIds.filter((id) => id !== memberId)
      : [...selectedMemberIds, memberId];
    setSelectedMemberIds(nextIds);
    if (!nextIds.includes(startingMemberId || '')) setStartingMemberId(nextIds[0] || null);
  };

  const toggleAddForm = () => {
    if (!showAddForm) {
      const eligibleIds = members.filter((member) => member.isActive && !member.homeMode).map((member) => member.id);
      setSelectedMemberIds(eligibleIds);
      setStartingMemberId(eligibleIds[0] || null);
    }
    setShowAddForm((visible) => !visible);
  };

  const myTurnTasks = useMemo(() => tasks.filter((task) => task.currentTurnMemberId === currentMember?.id), [tasks, currentMember?.id]);
  const visibleTasks = taskView === 'mine' ? myTurnTasks : tasks;

  return (
    <View style={styles.container}>
      <View style={styles.flex}>
      <KeyboardAwareScrollView enableOnAndroid={true} extraScrollHeight={Platform.OS === 'ios' ? 40 : 60} enableAutomaticScroll={true} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="always" keyboardDismissMode="on-drag" nestedScrollEnabled decelerationRate="normal" showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={themeColor("#5B4FDB")} />}>
        <Text accessibilityRole="header" style={styles.pageTitle}>Tasks</Text>
        {currentMember?.role === 'admin' && (
          <View style={styles.adminActionRow}>
            <Button
              title={showAddForm ? 'Cancel' : 'Create rotation'}
              variant="outline"
              onPress={toggleAddForm}
              icon={showAddForm ? <X size={16} color={themeColor("#FCA5A5")} /> : <Plus size={16} color={themeColor("#C4BCFF")} />}
            />
          </View>
        )}

        {showAddForm && (
          <Card style={styles.addCard}>
            <Text style={styles.cardTitle}>New rotation</Text>
            <Text style={styles.activeDaysLabel}>Quick task templates</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetScroller} contentContainerStyle={styles.presetRow} keyboardShouldPersistTaps="handled">
              {TASK_TEMPLATES.map((template) => <AnimatedPressable key={template} style={[styles.presetChip, newTaskTitle === template && styles.presetChipActive]} onPress={() => setNewTaskTitle(template)} scaleTo={0.94}><Text style={[styles.presetText, newTaskTitle === template && styles.presetTextActive]}>{template}</Text></AnimatedPressable>)}
            </ScrollView>
            <Input
              label="Task Title"
              placeholder="e.g. Bathroom Cleaning & Supplies"
              value={newTaskTitle}
              onChangeText={setNewTaskTitle}
            />
            <Text style={styles.activeDaysLabel}>Schedule preset</Text>
            <View style={styles.schedulePresetRow}>
              {SCHEDULE_PRESETS.map((preset) => {
                const selected = preset.days.length === activeDays.length && preset.days.every((day) => activeDays.includes(day));
                return <AnimatedPressable key={preset.label} style={[styles.schedulePreset, selected && styles.schedulePresetActive]} onPress={() => setActiveDays([...preset.days])} scaleTo={0.94}><Text style={[styles.schedulePresetText, selected && styles.schedulePresetTextActive]}>{preset.label}</Text></AnimatedPressable>;
              })}
            </View>
            <Text style={styles.activeDaysLabel}>Run this rotation on</Text>
            <View style={styles.dayRow}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, day) => {
                const selected = activeDays.includes(day);
                return <AnimatedPressable key={`${label}-${day}`} style={[styles.dayChip, selected && styles.dayChipActive]} onPress={() => setActiveDays((days) => selected ? (days.length > 1 ? days.filter((value) => value !== day) : days) : [...days, day])} scaleTo={0.9} accessibilityLabel={`Toggle ${label}`}><Text style={[styles.dayText, selected && styles.dayTextActive]}>{label}</Text>{selected && <Check size={9} color={themeColor("#FFFFFF")} />}</AnimatedPressable>;
              })}
            </View>
            <Text style={styles.activeDaysLabel}>Participants</Text>
            <Text style={styles.helperText}>Home-mode members are unavailable until they return.</Text>
            <View style={styles.participantList}>
              {members.filter((member) => member.isActive).map((member) => {
                const selected = selectedMemberIds.includes(member.id);
                const unavailable = member.homeMode;
                return (
                  <AnimatedPressable
                    key={member.id}
                    style={[styles.participantChip, selected && styles.participantChipActive, unavailable && styles.participantChipDisabled]}
                    onPress={() => !unavailable && toggleParticipant(member.id)}
                    disabled={unavailable}
                    scaleTo={0.94}
                  >
                    <View style={[styles.participantCheck, selected && styles.participantCheckActive]}>{selected && <Check size={11} color={themeColor("#FFFFFF")} />}</View>
                    <Text style={[styles.participantText, selected && styles.participantTextActive]} numberOfLines={1}>{member.displayName}</Text>
                    {unavailable && <Text style={styles.homeText}>Home</Text>}
                  </AnimatedPressable>
                );
              })}
            </View>
            {selectedMemberIds.length > 0 && <>
              <Text style={styles.activeDaysLabel}>Starts with</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetScroller} contentContainerStyle={styles.presetRow} keyboardShouldPersistTaps="handled">
                {selectedMemberIds.map((memberId) => {
                  const member = members.find((entry) => entry.id === memberId);
                  const selected = startingMemberId === memberId;
                  return <AnimatedPressable key={memberId} style={[styles.startChip, selected && styles.startChipActive]} onPress={() => setStartingMemberId(memberId)} scaleTo={0.94}><Text style={[styles.startText, selected && styles.startTextActive]}>{member?.displayName || 'Member'}</Text></AnimatedPressable>;
                })}
              </ScrollView>
            </>}
            <Text style={styles.activeDaysLabel}>Turn duration</Text>
            <View style={styles.durationRow}>
              {TURN_DURATIONS.map((duration) => <AnimatedPressable key={duration} style={[styles.durationChip, Number(daysPerTurn) === duration && styles.durationChipActive]} onPress={() => setDaysPerTurn(String(duration))} scaleTo={0.92}><Text style={[styles.durationText, Number(daysPerTurn) === duration && styles.durationTextActive]}>{duration === 7 ? '1 week' : `${duration} day${duration === 1 ? '' : 's'}`}</Text></AnimatedPressable>)}
            </View>
            <Input
              label="Custom days per turn"
              placeholder="e.g. 2"
              keyboardType="numeric"
              value={daysPerTurn}
              onChangeText={setDaysPerTurn}
            />
            <Button title="Save & Add Task" onPress={handleCreateTask} disabled={!newTaskTitle.trim() || selectedMemberIds.length === 0} />
          </Card>
        )}

        <View style={styles.spotlightCard}>
          <View style={styles.spotlightHeader}>
            <View style={styles.spotlightIcon}><CalendarClock size={16} color={themeColor("#C4BCFF")} /></View>
            <View style={styles.spotlightCopy}>
              <Text style={styles.spotlightTitle}>{myTurnTasks.length ? `${myTurnTasks.length} turn${myTurnTasks.length === 1 ? '' : 's'} need you` : 'No tasks due for you'}</Text>
              <Text style={styles.spotlightSub}>{tasks.length} active rotation{tasks.length === 1 ? '' : 's'} in this room</Text>
            </View>
          </View>
          <FilterChips options={[{ key: 'all', label: 'All rotations' }, { key: 'mine', label: 'My turn' }]} value={taskView} onChange={(key) => setTaskView(key as 'all' | 'mine')} style={styles.taskFilter} />
        </View>

        <Text style={styles.sectionHeader}>{taskView === 'mine' ? 'Your active turns' : 'Active Rotations'}</Text>

        {tasks.length === 0 ? (
          <EmptyState
            icon={<ClipboardList size={24} color={themeColor("#C4BCFF")} />}
            title="No task rotations yet"
            subtitle="Create a rotation so chores are shared fairly across the room."
          />
        ) : visibleTasks.length === 0 ? (
          <EmptyState icon={<UserCheck size={24} color={themeColor("#C4BCFF")} />} title="No turns assigned to you" subtitle="Switch to All rotations to see the room schedule." />
        ) : (
          visibleTasks.map((task, index) => {
            const currentTurnMember = members.find((m) => m.id === task.currentTurnMemberId);
            const isMyTurn = task.currentTurnMemberId === currentMember?.id;
            const eligibleRotation = task.rotationMemberIds.filter((memberId) => {
              const member = members.find((entry) => entry.id === memberId);
              return member?.isActive && !member.homeMode;
            });
            const currentIndex = eligibleRotation.indexOf(task.currentTurnMemberId);
            const nextMemberId = eligibleRotation.length
              ? eligibleRotation[currentIndex >= 0 ? (currentIndex + 1) % eligibleRotation.length : 0]
              : null;
            const nextMember = members.find((member) => member.id === nextMemberId);
            const nextChange = nextTaskRotationDate(task);

            return (
              <FadeInView key={task.id} delay={index * 80} duration={320}>
              <Card>
                <View style={styles.taskHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <RotateCw size={18} color={themeColor("#A89AFF")} />
                    <Text style={styles.taskTitle}>{task.title}</Text>
                  </View>
                  {currentMember?.role === 'admin' && (
                    <AnimatedPressable onPress={() => deleteTask(task.id)} hitSlop={10} scaleTo={0.8}>
                      <Trash2 size={16} color={themeColor("#FF6B6B")} />
                    </AnimatedPressable>
                  )}
                </View>

                <View style={[styles.turnBox, isMyTurn && styles.turnBoxMine]}>
                  <UserCheck size={18} color={isMyTurn ? themeColor("#74D6A3") : themeColor("#E8C57D")} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.turnLabel}>
                      {isMyTurn ? "IT'S YOUR TURN TODAY!" : "Current Turn:"}
                    </Text>
                    <Text style={styles.turnMemberName}>
                      {currentTurnMember?.isActive ? currentTurnMember.displayName : 'Inactive · admin rotation needed'}
                    </Text>
                  </View>
                  <View style={styles.daysBadge}>
                    <Text style={styles.daysText}>{task.daysPerTurn} day{task.daysPerTurn === 1 ? '' : 's'}</Text>
                  </View>
                </View>
                <Text style={styles.scheduleText}>Runs: {(task.activeDays?.length ? task.activeDays : [0, 1, 2, 3, 4, 5, 6]).map((day) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]).join(', ')}</Text>
                <View style={styles.nextTurnRow}><View style={{ flex: 1 }}><Text style={styles.nextTurnLabel}>Next in rotation</Text><Text style={styles.nextTurnValue}>{nextMember?.displayName || 'No eligible member'}</Text></View><View style={{ alignItems: 'flex-end' }}><Text style={styles.nextTurnLabel}>Scheduled change</Text><Text style={styles.nextTurnValue}>{new Date(nextChange).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text></View></View>

                <Text style={styles.rotationTitle}>Rotation Order:</Text>
                <View style={styles.rotationList}>
                  {task.rotationMemberIds.filter(id=>members.some(m=>m.id===id&&m.isActive)).map((mId, index) => {
                    const m = members.find((mem) => mem.id === mId);
                    const isTurnNow = mId === task.currentTurnMemberId;
                    return (
                      <View key={mId} style={[styles.rotationChip, isTurnNow && styles.rotationChipActive]}>
                        <Text style={[styles.rotationText, isTurnNow && styles.rotationTextActive]}>
                          {index + 1}. {m?.displayName || 'Member'}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                {(isMyTurn || currentMember?.role === 'admin') && (
                  <Button
                    title={isMyTurn ? 'Complete turn & rotate' : 'Rotate now (admin)'}
                    onPress={() => completeTaskTurn(task.id)}
                    icon={<CheckSquare size={16} color={themeColor("#FFFFFF")} />}
                    style={{ marginTop: 12 }}
                  />
                )}
              </Card>
              </FadeInView>
            );
          })
        )}
        <View style={{ height: 16 }} />
      </KeyboardAwareScrollView>
      </View>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080D1C',
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    padding: 16,
    paddingBottom: 96,
  },
  adminActionRow: {
    marginBottom: 12,
  },
  addCard: {
    marginBottom: 16,
  },
  pageTitle: { color: '#F5F7FF', fontSize: 26, fontWeight: '700', letterSpacing: -0.5, marginBottom: 16 },
  spotlightCard: { marginBottom: 16, padding: 12, borderRadius: 10, backgroundColor: '#121B32', borderWidth: 1, borderColor: 'rgba(196,188,255,0.2)' },
  spotlightHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  spotlightIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(91,79,219,0.2)', borderWidth: 1, borderColor: 'rgba(196,188,255,0.22)' },
  spotlightCopy: { flex: 1 },
  spotlightTitle: { color: '#F5F7FF', fontSize: 14, fontWeight: '700', marginTop: 2 },
  spotlightSub: { color: '#9BAAC8', fontSize: 10, marginTop: 2 },
  taskFilter: { marginTop: 10, marginBottom: 0 },
  cardTitle: {
    color: '#F5F7FF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  presetScroller: { marginHorizontal: -4, marginBottom: 12, maxHeight: 40 },
  presetRow: { gap: 7, paddingHorizontal: 4 },
  presetChip: { height: 34, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: '#394B70', backgroundColor: '#121B32' },
  presetChipActive: { borderColor: '#5B4FDB', backgroundColor: 'rgba(91, 79, 219, 0.16)' },
  presetText: { color: '#B0BDD7', fontSize: 11, fontWeight: '700' },
  presetTextActive: { color: '#C4BCFF' },
  schedulePresetRow: { flexDirection: 'row', gap: 7, marginBottom: 12 },
  schedulePreset: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: '#394B70', backgroundColor: '#121B32' },
  schedulePresetActive: { borderColor: '#8FBEFF', backgroundColor: 'rgba(143, 190, 255, 0.1)' },
  schedulePresetText: { color: '#B0BDD7', fontSize: 10, fontWeight: '600' },
  schedulePresetTextActive: { color: '#8FBEFF' },
  activeDaysLabel: { color: '#B0BDD7', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  helperText: { color: '#9BAAC8', fontSize: 11, marginTop: -5, marginBottom: 8 },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 5, marginBottom: 12 },
  dayChip: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: '#293A5C', alignItems: 'center', justifyContent: 'center', gap: 1 },
  dayChipActive: { backgroundColor: '#5B4FDB', borderColor: '#5B4FDB' },
  dayText: { color: '#B0BDD7', fontSize: 12, fontWeight: '600' },
  dayTextActive: { color: '#FFFFFF' },
  participantList: { gap: 7, marginBottom: 12 },
  participantChip: { minHeight: 40, paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C', flexDirection: 'row', alignItems: 'center', gap: 8 },
  participantChipActive: { backgroundColor: 'rgba(91, 79, 219, 0.18)', borderColor: '#5B4FDB' },
  participantChipDisabled: { opacity: 0.5 },
  participantCheck: { width: 18, height: 18, borderRadius: 5, borderWidth: 1, borderColor: '#9BAAC8', alignItems: 'center', justifyContent: 'center' },
  participantCheckActive: { backgroundColor: '#5B4FDB', borderColor: '#5B4FDB' },
  participantText: { color: '#DBE3F7', flex: 1, fontSize: 13, fontWeight: '700' },
  participantTextActive: { color: '#C4BCFF' },
  homeText: { color: '#E8C57D', fontSize: 10, fontWeight: '600' },
  startChip: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 10, backgroundColor: '#121B32', borderWidth: 1, borderColor: '#394B70' },
  startChipActive: { backgroundColor: 'rgba(116, 214, 163, 0.13)', borderColor: '#74D6A3' },
  startText: { color: '#B0BDD7', fontSize: 11, fontWeight: '700' },
  startTextActive: { color: '#BCEBD3' },
  durationRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 10 },
  durationChip: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#121B32', borderWidth: 1, borderColor: '#394B70' },
  durationChipActive: { backgroundColor: 'rgba(91, 79, 219, 0.16)', borderColor: '#5B4FDB' },
  durationText: { color: '#B0BDD7', fontSize: 10, fontWeight: '600' },
  durationTextActive: { color: '#C4BCFF' },
  sectionHeader: {
    color: '#F5F7FF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    flexWrap: 'wrap',
    gap: 8,
  },
  taskTitle: {
    color: '#F5F7FF',
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
    minWidth: 150,
  },
  turnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(232, 197, 125, 0.1)',
    padding: 12,
    borderRadius: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(232, 197, 125, 0.3)',
    marginBottom: 12,
  },
  turnBoxMine: {
    backgroundColor: 'rgba(116, 214, 163, 0.1)',
    borderColor: 'rgba(116, 214, 163, 0.3)',
  },
  turnLabel: {
    color: '#B0BDD7',
    fontSize: 11,
    fontWeight: '600',
  },
  turnMemberName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  rotationTitle: {
    color: '#B0BDD7',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  rotationList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  rotationChip: {
    backgroundColor: '#0D1529',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  rotationChipActive: {
    backgroundColor: '#5B4FDB',
  },
  rotationText: {
    color: '#B0BDD7',
    fontSize: 12,
  },
  rotationTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  daysBadge: {
    backgroundColor: '#0D1529',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#293A5C',
  },
  daysText: {
    color: '#A89AFF',
    fontSize: 10,
    fontWeight: '700',
  },
  scheduleText: { color: '#B0BDD7', fontSize: 11, marginTop: 10 },
  nextTurnRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 11, padding: 10, borderRadius: 11, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#394B70' },
  nextTurnLabel: { color: '#B0BDD7', fontSize: 9, fontWeight: '700', textTransform: 'uppercase' },
  nextTurnValue: { color: '#8FBEFF', fontSize: 12, fontWeight: '600', marginTop: 2 },
});
