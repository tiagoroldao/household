import '@adonisjs/inertia/types'

import type { VNodeProps, AllowedComponentProps, ComponentInstance } from 'vue'

type ExtractProps<T> = Omit<
  ComponentInstance<T>['$props'],
  keyof VNodeProps | keyof AllowedComponentProps
>

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'categories/index': ExtractProps<(typeof import('../../inertia/pages/categories/index.vue'))['default']>
    'chores/edit': ExtractProps<(typeof import('../../inertia/pages/chores/edit.vue'))['default']>
    'chores/index': ExtractProps<(typeof import('../../inertia/pages/chores/index.vue'))['default']>
    'chores/new': ExtractProps<(typeof import('../../inertia/pages/chores/new.vue'))['default']>
    'chores/show': ExtractProps<(typeof import('../../inertia/pages/chores/show.vue'))['default']>
    'chores/today': ExtractProps<(typeof import('../../inertia/pages/chores/today.vue'))['default']>
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.vue'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.vue'))['default']>
    'errors/setup_needed': ExtractProps<(typeof import('../../inertia/pages/errors/setup_needed.vue'))['default']>
  }
}
