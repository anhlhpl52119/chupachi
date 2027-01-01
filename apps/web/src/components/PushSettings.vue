<script setup lang="ts">
import { onMounted, shallowRef } from 'vue';

import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

const supported =
  typeof window !== 'undefined' &&
  window.isSecureContext &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;
const permission = shallowRef<NotificationPermission>(
  supported ? Notification.permission : 'default',
);
const subscription = shallowRef<PushSubscription | null>(null);
const busy = shallowRef(false);
const message = shallowRef('');

async function currentRegistration() {
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration?.active)
    throw new Error('Ứng dụng chưa sẵn sàng nhận thông báo. Hãy tải lại trang.');
  return registration;
}

onMounted(async () => {
  if (!supported) return;
  try {
    subscription.value = await (await currentRegistration()).pushManager.getSubscription();
  } catch {
    message.value = 'Ứng dụng chưa sẵn sàng nhận thông báo. Hãy tải lại trang.';
  }
});

function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const raw = atob(
    key
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(key.length / 4) * 4, '='),
  );
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

async function enable() {
  if (busy.value) return;
  busy.value = true;
  message.value = '';
  try {
    // This must happen directly in the click handler, especially on iOS.
    permission.value = await Notification.requestPermission();
    if (permission.value !== 'granted') {
      message.value = 'Quyền thông báo chưa được cấp. Hãy kiểm tra cài đặt của trình duyệt.';
      return;
    }
    const { data, response } = await api.GET('/v1/push/key');
    if (!response.ok || !data)
      throw new Error('Máy chủ chưa cấu hình thông báo hoặc không khả dụng.');
    const registration = await currentRegistration();
    const expected = keyBytes(data.publicKey);
    let device = await registration.pushManager.getSubscription();
    if (device?.options.applicationServerKey) {
      const current = new Uint8Array(device.options.applicationServerKey);
      if (
        current.length !== expected.length ||
        current.some((byte, index) => byte !== expected[index])
      ) {
        throw new Error(
          'Khóa thông báo đã thay đổi. Hãy tắt thông báo trên thiết bị này rồi bật lại.',
        );
      }
    }
    device ??= await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: expected,
    });
    subscription.value = device;
    const json = device.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth)
      throw new Error('Thiết bị trả về thông tin đăng ký không hợp lệ.');
    const result = await api.PUT('/v1/push/subscription', {
      body: { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } },
    });
    if (result.response.status === 409)
      throw new Error(
        'Thiết bị đã đăng ký với tài khoản khác. Đăng nhập tài khoản đó để tắt trước.',
      );
    if (!result.response.ok) throw new Error('Không thể lưu đăng ký thông báo. Vui lòng thử lại.');
    message.value = 'Đã bật thông báo cho thiết bị này.';
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : 'Không thể bật thông báo. Vui lòng thử lại.';
  } finally {
    busy.value = false;
  }
}

async function sendTest() {
  if (busy.value || !subscription.value) return;
  busy.value = true;
  message.value = '';
  try {
    const result = await api.POST('/v1/push/test', {
      body: { endpoint: subscription.value.endpoint },
    });
    if (result.response.status === 404)
      throw new Error('Đăng ký không còn hiệu lực. Hãy tắt rồi bật lại thông báo.');
    if (result.response.status === 429)
      throw new Error('Bạn đã thử quá nhiều lần. Vui lòng đợi vài phút.');
    if (result.response.status === 503) throw new Error('Máy chủ chưa cấu hình thông báo.');
    if (!result.response.ok) throw new Error('Không thể gửi thông báo thử. Vui lòng thử lại.');
    message.value = 'Đã gửi yêu cầu. Thông báo có thể đến sau vài giây.';
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'Không thể gửi thông báo thử.';
  } finally {
    busy.value = false;
  }
}

async function disable() {
  if (busy.value || !subscription.value) return;
  busy.value = true;
  message.value = '';
  try {
    const result = await api.DELETE('/v1/push/subscription', {
      body: { endpoint: subscription.value.endpoint },
    });
    if (!result.response.ok) throw new Error('Không thể xóa đăng ký trên máy chủ.');
    if (!(await subscription.value.unsubscribe()))
      throw new Error('Không thể tắt đăng ký trên thiết bị.');
    subscription.value = null;
    message.value = 'Đã tắt thông báo trên thiết bị này.';
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'Không thể tắt thông báo.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="flex flex-col gap-2" aria-labelledby="push-settings-title">
    <p id="push-settings-title" class="text-sm font-medium">Thông báo trên thiết bị này</p>
    <p v-if="!supported" class="text-sm text-muted-foreground">
      Thiết bị không hỗ trợ thông báo tại đây. Hãy dùng HTTPS; trên iPhone, thêm ứng dụng vào Màn
      hình chính rồi mở từ đó.
    </p>
    <p v-else-if="permission === 'denied'" class="text-sm text-muted-foreground">
      Quyền thông báo đang bị chặn. Hãy thay đổi quyền trong cài đặt thiết bị hoặc trình duyệt.
    </p>
    <template v-else>
      <Button type="button" variant="outline" class="min-h-11" :disabled="busy" @click="enable">{{
        subscription ? 'Đăng ký lại thiết bị' : 'Bật thông báo'
      }}</Button>
      <Button
        v-if="subscription"
        type="button"
        variant="outline"
        class="min-h-11"
        :disabled="busy"
        @click="sendTest"
        >Gửi thông báo thử</Button
      >
    </template>
    <Button
      v-if="supported && subscription"
      type="button"
      variant="outline"
      class="min-h-11"
      :disabled="busy"
      @click="disable"
      >Tắt thông báo</Button
    >
    <p v-if="message" role="status" class="text-sm text-muted-foreground">{{ message }}</p>
  </section>
</template>
