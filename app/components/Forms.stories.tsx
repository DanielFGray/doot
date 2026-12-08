import { useState } from 'react'
import { Button, Input, SelectMenu } from './Forms'

export const Select = () => {
  const [value, setValue] = useState('')
  return (
    <div className="flex flex-row gap-4 p-4 dark:bg-gray-900">
      <SelectMenu
        name="select"
        selected={value}
        setSelected={setValue}
        items={[
          { value: 'one', label: 'One' },
          { value: 'two', label: 'Two' },
          { value: 'three', label: 'Three' },
        ]}
      />
    </div>
  )
}

export const Inputs = () => (
  <div className="flex flex-col gap-4 p-4 dark:bg-gray-900">
    <Input name="test" value="input" type="text" />
    <div className="relative">
      <Input name="test" value="input with error" type="text" hasError />
    </div>
  </div>
)

export const Buttons = () => (
  <div className="flex flex-1 flex-col gap-2 p-4 dark:bg-gray-900">
    <div className="space-x-2">
      <Button size="xs" primary>
        Button
      </Button>
      <Button size="sm" primary>
        Button
      </Button>
      <Button primary>Button</Button>
      <Button size="lg" primary>
        Button
      </Button>
    </div>
    <div className="space-x-2">
      <Button size="xs">Button</Button>
      <Button size="sm">Button</Button>
      <Button>Button</Button>
      <Button size="lg">Button</Button>
    </div>
  </div>
)
