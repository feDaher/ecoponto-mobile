import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { Alert, RefreshControl, ScrollView, View } from 'react-native';

import type { CollectionPoint } from '@/domain/entities/collection-point';
import type { DisposalRecord } from '@/domain/entities/disposal-record';
import type { DisposalDecision } from '@/domain/repositories/disposal.repository';
import { getCategory } from '@/domain/value-objects/waste-category';
import { Badge, type BadgeTone } from '@/presentation/components/ui/badge';
import { Button } from '@/presentation/components/ui/button';
import { Card } from '@/presentation/components/ui/card';
import { Screen } from '@/presentation/components/ui/screen';
import { EmptyState, ErrorState, Loading } from '@/presentation/components/ui/states';
import { AppText } from '@/presentation/components/ui/text';
import { formatRelativeTime, formatWeight } from '@/presentation/features/points/formatting';
import {
  useDecideDisposal,
  useMyCollectionPoints,
  usePendingDisposals,
} from '@/presentation/hooks/use-collector';
import { getErrorMessage } from '@/presentation/hooks/result';
import { useTabBarInset } from '@/presentation/hooks/use-tab-bar-inset';
import { useUser } from '@/presentation/stores/session.store';

/**
 * Collector's panel (RB02 — Collector/Cooperative only).
 *
 * RB09 — citizens' disposals wait here for the collector: confirming credits
 * the citizen's points, cancelling discards a record that doesn't match what
 * was delivered. RB03 — the collector's points show their approval status.
 */
export default function CollectorScreen() {
  const user = useUser();
  const tabBarInset = useTabBarInset();
  const pending = usePendingDisposals();
  const points = useMyCollectionPoints();

  if (!user?.can('pickup:receive')) {
    return (
      <Screen title="Painel do coletor">
        <EmptyState
          icon="clipboard-check-outline"
          title="Área do coletor"
          description="Entre com uma conta de coletor ou cooperativa para usar o painel."
        />
      </Screen>
    );
  }

  const refreshing = pending.isRefetching || points.isRefetching;
  const refresh = () => {
    pending.refetch();
    points.refetch();
  };

  return (
    <Screen title="Painel do coletor" subtitle="Descartes recebidos e seus pontos." noPadding>
      <ScrollView
        contentContainerClassName="gap-4 px-4 pb-4"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <PendingSection query={pending} />
        <PointsSection query={points} />
        <View style={{ height: tabBarInset }} />
      </ScrollView>
    </Screen>
  );
}

function PendingSection({ query }: { query: ReturnType<typeof usePendingDisposals> }) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <AppText variant="heading">Descartes a confirmar</AppText>
        {query.data && query.data.length > 0 ? (
          <Badge label={String(query.data.length)} tone="warning" icon="clock-outline" />
        ) : null}
      </View>

      {query.isPending ? (
        <Loading label="Buscando descartes" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <Card className="flex-row items-center gap-3">
          <MaterialCommunityIcons name="check-all" size={22} color="#047857" />
          <AppText variant="body" tone="muted" className="flex-1">
            Nenhum descarte aguardando. Quando um cidadão registrar um descarte nos seus pontos, ele
            aparece aqui.
          </AppText>
        </Card>
      ) : (
        query.data.map((record) => <PendingDisposalCard key={record.id} record={record} />)
      )}
    </View>
  );
}

function PendingDisposalCard({ record }: { record: DisposalRecord }) {
  const decide = useDecideDisposal();
  const category = getCategory(record.category);

  const run = (decision: DisposalDecision) =>
    decide.mutate(
      { disposalId: record.id, decision },
      {
        onError: (error) => Alert.alert('Não foi possível concluir', getErrorMessage(error)),
      },
    );

  const confirmCancel = () =>
    Alert.alert(
      'Cancelar este descarte?',
      'Use quando o material não foi entregue ou não confere com o registro. O cidadão não recebe pontos.',
      [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Cancelar descarte', style: 'destructive', onPress: () => run('cancelled') },
      ],
    );

  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-3">
        <View
          style={{ backgroundColor: `${category.color}1A` }}
          className="h-10 w-10 items-center justify-center rounded-full"
        >
          <MaterialCommunityIcons name={category.icon as never} size={20} color={category.color} />
        </View>
        <View className="flex-1">
          <AppText variant="heading" numberOfLines={1}>
            {record.citizenName ?? 'Cidadão'}
          </AppText>
          <AppText variant="caption" tone="muted">
            {formatWeight(record.weightKg)} de {category.name.toLowerCase()} ·{' '}
            {formatRelativeTime(record.disposedAt)}
          </AppText>
          {record.collectionPointName ? (
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {record.collectionPointName}
            </AppText>
          ) : null}
        </View>
      </View>

      <View className="flex-row gap-2">
        <Button
          title="Cancelar"
          icon="close"
          variant="outline"
          className="flex-1"
          disabled={decide.isPending}
          onPress={confirmCancel}
        />
        <Button
          title="Confirmar"
          icon="check"
          className="flex-1"
          loading={decide.isPending}
          onPress={() => run('confirmed')}
        />
      </View>
    </Card>
  );
}

const STATUS_BADGE: Record<CollectionPoint['status'], { label: string; tone: BadgeTone }> = {
  approved: { label: 'No mapa', tone: 'success' },
  pending: { label: 'Em análise', tone: 'warning' },
  rejected: { label: 'Recusado', tone: 'danger' },
  suspended: { label: 'Inativo', tone: 'neutral' },
};

function PointsSection({ query }: { query: ReturnType<typeof useMyCollectionPoints> }) {
  const router = useRouter();

  return (
    <View className="gap-3">
      <AppText variant="heading">Meus pontos</AppText>

      {query.isPending ? (
        <Loading label="Buscando seus pontos" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <AppText variant="body" tone="muted">
          Você ainda não cadastrou nenhum ponto de coleta.
        </AppText>
      ) : (
        query.data.map((point) => {
          const badge = STATUS_BADGE[point.status];
          // Only approved points have a public page (RB03).
          const open = point.isVisibleOnMap ? () => router.push(`/point/${point.id}`) : undefined;

          return (
            <Card key={point.id} className="gap-2" onPress={open}>
              <View className="flex-row items-start justify-between gap-2">
                <AppText variant="heading" className="flex-1" numberOfLines={2}>
                  {point.name}
                </AppText>
                <Badge label={badge.label} tone={badge.tone} />
              </View>
              <AppText variant="caption" tone="muted" numberOfLines={2}>
                {point.address} · {point.city}
              </AppText>
              {point.status === 'pending' ? (
                <AppText variant="caption" tone="muted">
                  Aguardando a aprovação da administração para aparecer no mapa.
                </AppText>
              ) : null}
            </Card>
          );
        })
      )}

      <Button
        title="Cadastrar novo ponto"
        icon="map-marker-plus-outline"
        variant="outline"
        fullWidth
        onPress={() => router.push('/collector/new-point')}
      />
    </View>
  );
}
