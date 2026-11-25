
import os
import sys

def print_folder_structure(folder_path, prefix=""):
    try:
        entries = sorted(os.listdir(folder_path))
    except PermissionError:
        print(prefix + "└── [Permission Denied]")
        return

    for index, entry in enumerate(entries):
        full_path = os.path.join(folder_path, entry)
        is_last = index == len(entries) - 1

        connector = "└── " if is_last else "├── "
        print(prefix + connector + entry)

        if os.path.isdir(full_path):
            extension = "    " if is_last else "│   "
            print_folder_structure(full_path, prefix + extension)


if __name__ == "__main__":
    folder_path = sys.argv[1] if len(sys.argv) > 1 else input("Enter folder path: ")

    if os.path.isdir(folder_path):
        print(os.path.basename(os.path.abspath(folder_path)))
        print_folder_structure(folder_path)
    else:
        print("Invalid folder path!")
