import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';

import { WEEKDAY_SHORT_NAME, type Weekday } from '@/domain/entities/opening-hours';
import { WASTE_CATEGORIES, type WasteCategoryId } from '@/domain/value-objects/waste-category';
import { Button } from '@/presentation/components/ui/button';
import { Card } from '@/presentation/components/ui/card';
import { Chip } from '@/presentation/components/ui/chip';
import { KeyboardAwareScrollView } from '@/presentation/components/ui/keyboard-aware-scroll-view';
import { MaskedTextField } from '@/presentation/components/ui/masked-text-field';
import { Screen } from '@/presentation/components/ui/screen';
import { AppText } from '@/presentation/components/ui/text';
import { TextField } from '@/presentation/components/ui/text-field';
import {
  useCurrentPosition,
  useGeocodeAddress,
  useRegisterCollectionPoint,
} from '@/presentation/hooks/use-collector';
import { getErrorMessage } from '@/presentation/hooks/result';
import { useUser } from '@/presentation/stores/session.store';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
type LatLng = { latitude: number; longitude: number };

const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Accreditation of a collection point by the collector (RB02).
 *
 * RB03 — the point is born pending: it only shows on the map after the
 * administrator approves it. RB04 — location from the device's GPS or from the
 * typed address. RB05 — at least one category. RB06 — at least one opening day.
 * RB08 — the WhatsApp number is only shown with the collector's consent.
 */
export default function NewCollectionPointScreen() {
  const user = useUser();
  const position = useCurrentPosition();
  const geocode = useGeocodeAddress();
  const register = useRegisterCollectionPoint();

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState(user?.city ?? '');
  const [description, setDescription] = useState('');
  const [categories, setCategories] = useState<WasteCategoryId[]>([]);
  const [days, setDays] = useState<Weekday[]>([1, 2, 3, 4, 5]);
  const [opensAt, setOpensAt] = useState('08:00');
  const [closesAt, setClosesAt] = useState('17:00');
  const [whatsApp, setWhatsApp] = useState('');
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [coordinate, setCoordinate] = useState<LatLng | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((value) => value !== item) : [...list, item];

  const locateHere = () => {
    setError(null);
    position.mutate(undefined, {
      onSuccess: (found) => setCoordinate({ latitude: found.latitude, longitude: found.longitude }),
      onError: (cause) => setError(getErrorMessage(cause)),
    });
  };

  const locateByAddress = () => {
    setError(null);
    geocode.mutate(`${address}, ${city}`, {
      onSuccess: (found) => {
        if (found) setCoordinate({ latitude: found.latitude, longitude: found.longitude });
        else setError('Endereço não encontrado. Confira o texto ou use sua localização.');
      },
      onError: (cause) => setError(getErrorMessage(cause)),
    });
  };

  const submit = () => {
    setError(null);

    if (!coordinate) {
      setError('Defina a localização do ponto (RB04): use o GPS ou busque pelo endereço.');
      return;
    }
    if (!TIME.test(opensAt) || !TIME.test(closesAt) || opensAt >= closesAt) {
      setError('Informe os horários como 08:00 e com o fechamento depois da abertura.');
      return;
    }

    register.mutate(
      {
        name: name.trim(),
        address: address.trim(),
        city: city.trim(),
        latitude: coordinate.latitude,
        longitude: coordinate.longitude,
        categories,
        openingHours: days.map((weekday) => ({ weekday, opensAt, closesAt })),
        description: description.trim() || undefined,
        whatsAppContact: whatsApp.trim() || undefined,
        showWhatsApp: showWhatsApp && Boolean(whatsApp.trim()),
      },
      {
        onSuccess: () => {
          Alert.alert(
            'Ponto enviado para análise',
            'Ele aparece no mapa assim que a administração aprovar o cadastro.',
          );
          router.back();
        },
        onError: (cause) => setError(getErrorMessage(cause)),
      },
    );
  };

  return (
    <Screen edges={[]} noPadding>
      <KeyboardAwareScrollView contentContainerClassName="gap-4 px-4 py-4 pb-10">
        <Card className="flex-row gap-3">
          <MaterialCommunityIcons name="information-outline" size={20} color="#0284C7" />
          <AppText variant="caption" tone="muted" className="flex-1">
            O ponto entra em análise e só aparece no mapa depois de aprovado pela administração.
          </AppText>
        </Card>

        <TextField label="Nome do ponto" value={name} onChangeText={setName} />
        <TextField
          label="Endereço"
          placeholder="Rua, número — bairro"
          value={address}
          onChangeText={setAddress}
        />
        <TextField label="Cidade" value={city} onChangeText={setCity} />

        <View className="gap-2">
          <AppText variant="heading">Localização</AppText>
          <View className="flex-row gap-2">
            <Button
              title="Estou no ponto"
              icon="crosshairs-gps"
              variant="outline"
              className="flex-1"
              loading={position.isPending}
              onPress={locateHere}
            />
            <Button
              title="Pelo endereço"
              icon="map-search-outline"
              variant="outline"
              className="flex-1"
              disabled={!address.trim() || !city.trim()}
              loading={geocode.isPending}
              onPress={locateByAddress}
            />
          </View>
          <AppText variant="caption" tone={coordinate ? 'brand' : 'muted'}>
            {coordinate
              ? `Localização definida: ${coordinate.latitude.toFixed(5)}, ${coordinate.longitude.toFixed(5)}`
              : 'Ainda sem localização.'}
          </AppText>
        </View>

        <View className="gap-2">
          <AppText variant="heading">Materiais aceitos</AppText>
          <View className="flex-row flex-wrap gap-2">
            {WASTE_CATEGORIES.map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                icon={category.icon as IconName}
                color={category.color}
                selected={categories.includes(category.id)}
                onPress={() => setCategories((list) => toggle(list, category.id))}
              />
            ))}
          </View>
        </View>

        <View className="gap-2">
          <AppText variant="heading">Dias e horário de funcionamento</AppText>
          <View className="flex-row flex-wrap gap-2">
            {WEEKDAYS.map((day) => (
              <Chip
                key={day}
                label={WEEKDAY_SHORT_NAME[day]}
                selected={days.includes(day)}
                onPress={() => setDays((list) => toggle(list, day))}
              />
            ))}
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextField
                label="Abre às"
                placeholder="08:00"
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                value={opensAt}
                onChangeText={setOpensAt}
              />
            </View>
            <View className="flex-1">
              <TextField
                label="Fecha às"
                placeholder="17:00"
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                value={closesAt}
                onChangeText={setClosesAt}
              />
            </View>
          </View>
        </View>

        <TextField
          label="Descrição (opcional)"
          placeholder="Como entregar, regras de aceite…"
          multiline
          value={description}
          onChangeText={setDescription}
        />

        <View className="gap-2">
          <MaskedTextField
            mask="phone"
            label="WhatsApp (opcional)"
            placeholder="(33) 9 8888-7777"
            value={whatsApp}
            onChangeText={setWhatsApp}
          />
          <View className="flex-row items-center justify-between gap-3">
            <AppText variant="body" className="flex-1">
              Mostrar o WhatsApp na ficha pública do ponto
            </AppText>
            <Switch value={showWhatsApp} onValueChange={setShowWhatsApp} />
          </View>
        </View>

        {error ? (
          <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}

        <Button
          title="Enviar para análise"
          icon="send-outline"
          size="lg"
          fullWidth
          loading={register.isPending}
          onPress={submit}
        />
      </KeyboardAwareScrollView>
    </Screen>
  );
}
