import { CakeIcon, ExclamationIcon } from '@heroicons/react/outline'
import { useState } from 'react'
import { Button, Input, SelectMenu } from './Forms'
import { Modal } from './Modal'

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

export const Modals = () => {
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showNormalModal, setShowNormalModal] = useState(false)
  return (
    <div>
      <div className="space-x-2">
        <Button primary onClick={() => setShowNormalModal(true)}>
          open normal modal
        </Button>
        <Button className="bg-red-500" onClick={() => setShowDeleteModal(true)}>
          open danger modal
        </Button>
      </div>
      <Modal
        open={showNormalModal}
        title="a modal?"
        close={() => setShowNormalModal(false)}
        iconColor="text-primary-600"
        confirmed={() => {
          setShowNormalModal(false)
        }}
        icon={CakeIcon}
        action="OK"
      >
        is this a modal?
      </Modal>
      <Modal
        open={showDeleteModal}
        title="Delete post?"
        close={() => setShowDeleteModal(false)}
        confirmed={() => {
          setShowDeleteModal(false)
        }}
        danger
        icon={ExclamationIcon}
        action="delete"
      >
        Are you sure you want to delete your post?
      </Modal>
    </div>
  )
}
