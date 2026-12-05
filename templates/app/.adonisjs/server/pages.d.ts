import '@adonisjs/inertia/types'

import type { VNodeProps, AllowedComponentProps, ComponentInstance } from 'vue'

type ExtractProps<T> = Omit<
  ComponentInstance<T>['$props'],
  keyof VNodeProps | keyof AllowedComponentProps
>

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.vue'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.vue'))['default']>
    'errors/setup_needed': ExtractProps<(typeof import('../../inertia/pages/errors/setup_needed.vue'))['default']>
    'items/index': ExtractProps<(typeof import('../../inertia/pages/items/index.vue'))['default']>
    'items/show': ExtractProps<(typeof import('../../inertia/pages/items/show.vue'))['default']>
  }
}
