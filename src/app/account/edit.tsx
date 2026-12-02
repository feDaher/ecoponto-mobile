import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { Alert, View } from 'react-native';

import { AppError } from '@/core/errors';
import { Button } from '@/presentation/components/ui/button';
import { KeyboardAwareScrollView } from '@/presentation/components/ui/keyboard-aware-scroll-view';
import { MaskedTextField } from '@/presentation/components/ui/masked-text-field';
import { Screen } from '@/presentation/components/ui/screen';
import { AppText } from '@/presentation/components/ui/text';
import { TextField } from '@/presentation/components/ui/text-field';
import { useUpdateProfile } from '@/presentation/hooks/use-account';
import { getErrorMessage } from '@/presentation/hooks/result';
import { useUser } from '@/presentation/stores/session.store';

type ProfileForm = { name: string; phone: string; city: string };

const FIELDS = ['name', 'phone', 'city'] as const;

/**
 * RB01 — the user keeps their registration up to date. E-mail and access
 * profile are not editable here (the e-mail is the login; the role is the admin's).
 * The rules are the use case's, so the errors match the API's.
 */
export default function EditProfileScreen() {
  const user = useUser();
  const updateProfile = useUpdateProfile();
  const { control, handleSubmit, setError } = useForm<ProfileForm>({
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone.digits ?? '',
      city: user?.city ?? '',
    },
  });

  if (!user) {
    return (
      <Screen edges={[]}>
        <AppText variant="body" tone="muted" className="pt-6 text-center">
          Entre na sua conta para editar seus dados.
        </AppText>
      </Screen>
    );
  }

  const submit = handleSubmit((data) =>
    updateProfile.mutate(data, {
      onSuccess: () => {
        Alert.alert('Dados atualizados', 'Seu cadastro foi salvo.');
        router.back();
      },
      onError: (error) => {
        const field = error instanceof AppError ? error.field : undefined;
        const message = getErrorMessage(error);
        if (field && (FIELDS as readonly string[]).includes(field)) {
          setError(field as (typeof FIELDS)[number], { message });
        } else {
          Alert.alert('Não foi possível salvar', message);
        }
      },
    }),
  );

  return (
    <Screen edges={[]} noPadding>
      <KeyboardAwareScrollView contentContainerClassName="gap-4 px-4 py-4 pb-10">
        <AppText variant="caption" tone="muted">
          O e-mail ({user.email.value}) é o seu login e não pode ser alterado por aqui.
        </AppText>

        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <TextField
              label="Nome completo"
              autoComplete="name"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={error?.message}
              editable={!updateProfile.isPending}
            />
          )}
        />

        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <MaskedTextField
              mask="phone"
              label="Telefone"
              placeholder="(33) 9 8888-7777"
              hint="Com DDD."
              autoComplete="tel"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={error?.message}
              editable={!updateProfile.isPending}
            />
          )}
        />

        <Controller
          control={control}
          name="city"
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <TextField
              label="Cidade"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={error?.message}
              editable={!updateProfile.isPending}
            />
          )}
        />

        <View className="pt-2">
          <Button
            title="Salvar alterações"
            icon="content-save-outline"
            size="lg"
            fullWidth
            loading={updateProfile.isPending}
            onPress={submit}
          />
        </View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}
