import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)
export const WorkspaceContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

export function useWorkspace() {
  return useContext(WorkspaceContext)
}
